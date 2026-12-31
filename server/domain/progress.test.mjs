/**
 * Progression d'un compte (calcul pur) : niveaux, bilan d'une partie, succès, paquets
 * gagnés, look vérifié (les paquets eux-mêmes : `packs.test.mjs`).
 */
import { test, describe } from 'node:test'
import assert from 'node:assert'
import {
  DEFAULT_LOOK, XP, applyGame, checkLook, emptyProgress, gameSummaryFor, isBaseAllowed, isGatedBase, levelOf,
  levelProgress, normalizeProgress, toPublicLook, toPublicProgress, xpForLevel,
} from './progress.js'

const summary = (over = {}) => ({
  extracts: 2, found: 0, fastFinds: 0, bestMs: null, foundByCategory: {},
  rank: 2, players: 2, score: 0, teamWin: false, ...over,
})

describe('Niveaux', () => {
  test('paliers 0, 100, 300, 600', () => {
    assert.deepStrictEqual([1, 2, 3, 4].map(xpForLevel), [0, 100, 300, 600])
    assert.strictEqual(levelOf(0), 1)
    assert.strictEqual(levelOf(99), 1)
    assert.strictEqual(levelOf(100), 2)
    assert.strictEqual(levelOf(650), 4)
    assert.deepStrictEqual(levelProgress(150), { level: 2, xp: 150, from: 100, to: 300 })
  })

  test('une progression abîmée est complétée, rien de négatif', () => {
    const p = normalizeProgress({ xp: -5, games: 3.7, achievements: { x: 12, y: '2026-01-01' }, foundByCategory: { a: 0, b: 2 } })
    assert.strictEqual(p.xp, 0)
    assert.strictEqual(p.games, 3)
    assert.deepStrictEqual(p.achievements, { y: '2026-01-01' })
    assert.deepStrictEqual(p.foundByCategory, { b: 2 })
    // un compte d'avant qui n'a jamais joué : rien, sauf les personnages, alors libres
    assert.deepStrictEqual({ ...normalizeProgress(null), owned: [] }, emptyProgress())
  })
})

describe('Une partie', () => {
  test('première partie perdue sans rien trouver : expérience de base et un succès', () => {
    const { progress, gained } = applyGame(null, summary(), 'T')
    assert.strictEqual(gained.xp, XP.GAME)
    assert.strictEqual(progress.games, 1)
    assert.deepStrictEqual(gained.achievements.map(a => a.id), ['premiere-partie'])
    assert.strictEqual(progress.achievements['premiere-partie'], 'T')
    // un succès, un paquet
    assert.strictEqual(gained.packs, 1)
  })

  test('victoire rapide : expérience, succès, un paquet par succès', () => {
    const { progress, gained } = applyGame(null, summary({
      found: 2, fastFinds: 2, bestMs: 1500, rank: 1, score: 200, foundByCategory: { films: 2 },
    }))
    assert.strictEqual(gained.xp, XP.GAME + 2 * XP.FOUND + 2 * XP.FAST + XP.WIN)
    const ids = gained.achievements.map(a => a.id)
    for (const id of ['premiere-partie', 'dans-le-mille', 'eclair', 'premiere-victoire']) assert.ok(ids.includes(id), id)
    assert.ok(!ids.includes('sans-faute'), 'deux extraits ne font pas un sans-faute')
    assert.strictEqual(gained.packs, gained.achievements.length + gained.level - gained.levelBefore)
    assert.ok(!('unlocked' in gained), 'plus de pièce débloquée par palier')
    assert.strictEqual(progress.wins, 1)
    assert.strictEqual(progress.bestMs, 1500)
    assert.deepStrictEqual(progress.foundByCategory, { films: 2 })
  })

  test('un succès ne tombe qu’une fois ; seul, on ne gagne pas', () => {
    const first = applyGame(null, summary({ rank: 1, score: 50, players: 1, found: 1 }))
    assert.strictEqual(first.progress.wins, 0)
    const second = applyGame(first.progress, summary())
    assert.ok(!second.gained.achievements.some(a => a.id === 'premiere-partie'))
  })

  test('sans faute dès 5 extraits, montée de niveau : un paquet de plus', () => {
    const { gained } = applyGame({ xp: 280 }, summary({ extracts: 5, found: 5 }))
    assert.ok(gained.achievements.some(a => a.id === 'sans-faute'))
    assert.strictEqual(gained.levelBefore, 2)
    assert.strictEqual(gained.level, 3)
    assert.strictEqual(gained.packs, 1 + gained.achievements.length)
  })

  test('bilan depuis le salon : trouvailles, temps, thèmes, rang, équipe', () => {
    const room = {
      players: [
        { id: 'a', score: 150, team: 'rose' },
        { id: 'b', score: 150, team: 'cyan' },
        { id: 'c', score: 300, isAnimator: true },
      ],
      questions: [{ category: 'films' }, { category: ['animes', 'films'] }],
      roundHistory: [
        { questionIndex: 0, found: ['a', 'b'], foundAt: { a: 2500, b: 4000 } },
        { questionIndex: 1, found: ['a'], foundAt: { a: 1200 } },
      ],
    }
    const s = gameSummaryFor(room, room.players[0], { rose: 1, cyan: 2 })
    assert.deepStrictEqual(s, {
      extracts: 2, found: 2, fastFinds: 2, bestMs: 1200, foundByCategory: { films: 2, animes: 1 },
      rank: 1, players: 2, score: 150, teamWin: true,
    })
    const anime = { ...room, questions: [{ category: 'animes-openings' }, { category: ['animes', 'animes-endings'] }] }
    assert.deepStrictEqual(
      gameSummaryFor(anime, room.players[0]).foundByCategory, { animes: 2 },
      'openings et endings comptent ensemble, une fois par extrait'
    )
    const disney = { ...room, questions: [{ category: 'disney' }, { category: 'films' }] }
    assert.deepStrictEqual(gameSummaryFor(disney, room.players[0]).foundByCategory, { films: 2 }, 'Disney compte comme films')
    const nouveaux = { ...room, questions: [{ category: 'films-animes' }, { category: 'youtubeurs' }] }
    assert.deepStrictEqual(gameSummaryFor(nouveaux, room.players[0]).foundByCategory, { films: 1, chansons: 1 })
    assert.strictEqual(gameSummaryFor(room, room.players[1]).rank, 1, 'égalité : même rang, animateur hors classement')
    assert.strictEqual(gameSummaryFor(room, room.players[1]).teamWin, false)
  })
})

describe('Avatar', () => {
  test('personnages libres et à débloquer', () => {
    assert.ok(isBaseAllowed('🐼', emptyProgress()))
    assert.ok(isGatedBase('🐙'))
    assert.ok(!isBaseAllowed('🐙', emptyProgress()))
    assert.ok(isBaseAllowed('🐙', { xp: xpForLevel(5) }))
    assert.ok(!isBaseAllowed('💩', { xp: 1e9 }), 'hors catalogue')
  })

  test('look : pièce pas à soi refusée, titre verrouillé avec l’indice, inconnu refusé, cases gardées', () => {
    const p = normalizeProgress({ xp: 0 })
    assert.match(checkLook({ bg: 'violet' }, null, p).error, /paquets/)
    assert.match(checkLook({ frame: 'or' }, null, p).error, /paquets/)
    assert.match(checkLook({ title: 'champion' }, null, p).error, /Champion/)
    assert.ok(checkLook({ bg: 'violet' }, null, { ...p, owned: ['bg:violet'] }).look)
    assert.strictEqual(checkLook({ bg: 'inconnu' }, null, p).error, 'Avatar invalide.')
    assert.strictEqual(checkLook('rose', null, p).error, 'Avatar invalide.')
    const ok = checkLook({ bg: 'rose' }, { frame: 'neon' }, p)
    assert.deepStrictEqual(ok.look, { bg: 'rose', frame: 'neon', effect: 'aucun', title: 'aucun' })
    assert.match(checkLook({ effect: 'halo' }, null, p).error, /paquets/)
    assert.strictEqual(checkLook({ effect: 'halo' }, null, { ...p, owned: ['effect:halo'] }).look.effect, 'halo')
    // plus de case accessoire (les lunettes viennent avec des palettes) : un ancien accessoire part
    assert.ok(!('accessory' in checkLook({ bg: 'rose' }, { accessory: 'couronne' }, p).look))
    assert.ok(!('accessory' in checkLook({ accessory: 'soleil' }, null, p).look))
  })

  test('look public : ids, texte du titre, null si rien', () => {
    assert.strictEqual(toPublicLook(null), null)
    assert.strictEqual(toPublicLook({ bg: 'aucun' }), null)
    // un ancien accessoire enregistré ne sort plus
    assert.deepStrictEqual(toPublicLook({ bg: 'cyan', frame: 'or', accessory: 'soleil', title: 'champion' }), {
      bg: 'cyan', frame: 'or', title: 'Champion', chibi: null,
    })
    assert.deepStrictEqual(toPublicLook({ bg: 'bidon', title: 'eclair' }), {
      bg: 'aucun', frame: 'aucun', title: 'Éclair', chibi: null,
    })
  })

  test('vue Profil : catalogue avec pièces possédées et raretés, paquets, succès datés', () => {
    const view = toPublicProgress({ xp: 120, games: 1, achievements: { 'premiere-partie': 'T' }, owned: ['bg:violet'], shards: 30 }, { bg: 'violet' })
    assert.strictEqual(view.level, 2)
    assert.strictEqual(view.stats.games, 1)
    assert.strictEqual(view.achievements.find(a => a.id === 'premiere-partie').unlockedAt, 'T')
    assert.strictEqual(view.achievements.find(a => a.id === 'champion').unlockedAt, null)
    const cyan = view.catalog.bg.find(i => i.id === 'cyan')
    assert.deepStrictEqual([cyan.unlocked, cyan.rarity, cyan.price], [false, 'rare', 120])
    assert.strictEqual(view.catalog.bg.find(i => i.id === 'violet').unlocked, true)
    assert.deepStrictEqual(view.catalog.bg.find(i => i.id === 'rose'), { id: 'rose', label: 'Club', unlocked: true, rarity: null, price: null })
    assert.deepStrictEqual(view.packs, { earned: 2, opened: 0, available: 2 }, 'niveau 2 et un succès')
    assert.strictEqual(view.shards, 30)
    const pulsar = view.chibi.find(a => a.id === 'pulsar')
    assert.deepStrictEqual(pulsar.palettes.map(pal => pal.unlocked), [true, ...pulsar.palettes.slice(1).map(() => false)], 'seule la palette dessinée est offerte')
    assert.deepStrictEqual(pulsar.palettes.slice(-4).map(pal => [pal.id, pal.rarity]), [['samourai', 'legendaire'], ['ninja', 'mythique'], ['astronaute', 'legendaire'], ['platine', 'legendaire']])
    assert.deepStrictEqual(view.catalog.effect.find(i => i.id === 'prisme'), { id: 'prisme', label: 'Prisme', unlocked: false, rarity: 'mythique', price: 1000 })
    assert.strictEqual(view.catalog.title.find(i => i.id === 'champion').hint, 'Succès « Champion »')
    assert.strictEqual(view.look.bg, 'violet')
    assert.strictEqual(view.look.frame, 'aucun')
  })
})
