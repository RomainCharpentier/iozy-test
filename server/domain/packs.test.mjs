/**
 * Paquets (calcul pur) : paquets gagnés, tirage, doublons en éclats, achat au choix,
 * reprise d'une progression d'avant les paquets.
 */
import { test, describe } from 'node:test'
import assert from 'node:assert'
import { CHARACTERS, ODDS, PACK_SIZE, PRICES, RARITY, SHARDS, buyPiece, normalizeOwned, openPack, owns, packsOf } from './packs.js'
import { CHIBI_AVATARS, STARTER_AVATARS } from './chibi.js'
import { emptyProgress, normalizeProgress, openPackFor, buyPieceFor, xpForLevel } from './progress.js'

/** Un tirage fixé : renvoie les valeurs dans l'ordre, en boucle */
const fixed = (...values) => {
  let i = 0
  return () => values[i++ % values.length]
}

describe('Paquets', () => {
  test('un par niveau gagné et un par succès, moins ceux ouverts', () => {
    assert.deepStrictEqual(packsOf(emptyProgress(), 1), { earned: 0, opened: 0, available: 0 })
    const p = { ...emptyProgress(), achievements: { a: 'T', b: 'T' }, packsOpened: 3 }
    assert.deepStrictEqual(packsOf(p, 4), { earned: 5, opened: 3, available: 2 })
  })

  test('les chances font 100 %, chaque rareté a des pièces', () => {
    assert.strictEqual(Object.values(ODDS).reduce((a, b) => a + b, 0), 100)
    for (const r of Object.keys(ODDS)) assert.ok(Object.values(RARITY).includes(r), r)
  })

  test('chaque personnage a un seul skin mythique et au moins un légendaire', () => {
    const chromas = ['Corail', 'Cerise', 'Menthe', 'Minuit', 'Or', 'Platine']
    for (const { id, palettes } of CHIBI_AVATARS) {
      const skins = palettes.slice(1).filter(([, name]) => !chromas.includes(name)).map(([pid]) => RARITY[`palette:${id}:${pid}`])
      assert.strictEqual(skins.filter(r => r === 'mythique').length, 1, id)
      assert.ok(skins.includes('legendaire'), id)
    }
  })

  test('une mythique (1 %) : une tenue mythique ou le Prisme', () => {
    const p = { ...emptyProgress(), achievements: { a: 'T' } }
    // le tirage part des mythiques (0 à 1 %)
    const { pieces } = openPack(p, 1, fixed(0.99, 0, 0.99, 0, 0.005, 0))
    const top = pieces[PACK_SIZE - 1]
    assert.strictEqual(top.rarity, 'mythique')
    assert.match(top.key, /^(palette:(pulsar:ninja|groove:pirate|orbit-7:mecha|bobine:magique|kazoo:combat|miso:mage|riff:glam|maestra:opera|diva:phenix|aura:abysses|roc:geode)|effect:prisme)$/)
  })

  test('les effets sortent des paquets, « aucun » est à tous', () => {
    assert.ok(owns(emptyProgress(), 'effect:aucun'))
    assert.ok(!owns(emptyProgress(), 'effect:halo'))
    assert.ok(owns({ ...emptyProgress(), owned: ['effect:halo'] }, 'effect:halo'))
  })

  test('sans paquet : refusé', () => {
    assert.ok(openPack(emptyProgress(), 1).error)
  })

  test('trois pièces différentes, la plus rare en dernier, enregistrées', () => {
    const p = { ...emptyProgress(), achievements: { a: 'T' } }
    // le tirage part des légendaires (0 à 5), puis rares (5 à 30) : 0.99 commune, 0.1 rare, 0.01 légendaire
    const { progress, pieces } = openPack(p, 1, fixed(0.99, 0, 0.1, 0, 0.01, 0))
    assert.strictEqual(pieces.length, PACK_SIZE)
    assert.deepStrictEqual(pieces.map(x => x.rarity), ['commune', 'rare', 'legendaire'])
    assert.strictEqual(new Set(pieces.map(x => x.key)).size, PACK_SIZE)
    assert.ok(pieces.every(x => x.isNew && x.shards === 0))
    assert.strictEqual(progress.packsOpened, 1)
    for (const x of pieces) assert.ok(owns(progress, x.key), x.key)
    assert.strictEqual(packsOf(progress, 1).available, 0)
  })

  test('une pièce déjà à soi devient des éclats', () => {
    const p = { ...emptyProgress(), achievements: { a: 'T' }, owned: Object.keys(RARITY), shards: 5 }
    const { progress, pieces } = openPack(p, 1, fixed(0.99, 0))
    assert.ok(pieces.every(x => !x.isNew))
    assert.strictEqual(progress.shards, 5 + pieces.reduce((n, x) => n + SHARDS[x.rarity], 0))
  })

  test('acheter : assez d’éclats, pas déjà à soi, pièce connue', () => {
    const p = { ...emptyProgress(), shards: PRICES.rare }
    const { progress } = buyPiece(p, 'bg:cyan')
    assert.ok(owns(progress, 'bg:cyan'))
    assert.strictEqual(progress.shards, 0)
    assert.match(buyPiece(progress, 'bg:cyan').error, /déjà/)
    assert.match(buyPiece(progress, 'bg:vert').error, /manque 120/)
    assert.ok(buyPiece(p, 'bg:rose').error, 'pièce de départ : pas à vendre')
    assert.ok(buyPiece(p, 'bg:inconnu').error)
  })

  test('les pièces de départ sont à tous', () => {
    for (const key of ['bg:aucun', 'bg:rose', 'frame:aucun', 'palette:pulsar:origin']) assert.ok(owns(emptyProgress(), key), key)
    assert.ok(!owns(emptyProgress(), 'palette:pulsar:neon'))
  })

  test('trois personnages au départ ; les autres se gagnent, leurs tenues ensuite', () => {
    const fresh = { ...emptyProgress(), gifts: 200, shards: 10000 }
    assert.strictEqual(CHARACTERS.length, CHIBI_AVATARS.length - STARTER_AVATARS.length)
    assert.ok(owns(fresh, 'palette:groove:origin') && !owns(fresh, 'palette:miso:origin'))
    // 200 paquets : jamais une tenue d'un personnage qu'on n'avait pas en ouvrant
    let progress = fresh
    for (let i = 0; i < 200; i += 1) {
      const before = progress
      const opened = openPack(progress, 1)
      for (const { key } of opened.pieces) {
        const [slot, avatar, palette] = key.split(':')
        if (slot === 'palette' && palette !== 'origin') assert.ok(owns(before, `palette:${avatar}:origin`), key)
      }
      progress = opened.progress
    }
    assert.match(buyPiece(fresh, 'palette:miso:peche').error, /d’abord Miso/)
    const { progress: withMiso } = buyPiece(fresh, 'palette:miso:origin')
    assert.ok(buyPiece(withMiso, 'palette:miso:peche').progress)
  })

  test('un compte d’avant garde tous les personnages, un nouveau non', () => {
    for (const old of [null, { xp: 0 }, { xp: 500, owned: ['bg:cyan'] }]) {
      const p = normalizeProgress(old)
      assert.ok(CHARACTERS.every(key => owns(p, key)))
      assert.deepStrictEqual(normalizeProgress(p), p, 'et les garde une fois enregistré')
    }
    assert.deepStrictEqual(normalizeProgress(emptyProgress()).owned, [])
  })

  test('une progression d’avant les paquets garde ce que ses paliers donnaient', () => {
    const legacy = normalizeProgress({ xp: xpForLevel(4), achievements: { 'premiere-victoire': 'T' } })
    assert.deepStrictEqual(legacy.owned.filter(key => !CHARACTERS.includes(key)).sort(), ['bg:ambre', 'bg:cyan', 'bg:violet', 'frame:neon', 'frame:or'])
    // une fois enregistrée, la liste ne grandit plus avec le niveau
    assert.deepStrictEqual(normalizeOwned([], { level: 20, achievements: {} }), [])
    assert.deepStrictEqual(normalizeOwned(['bg:cyan', 'bg:cyan', 'bidon'], { level: 1 }), ['bg:cyan'])
  })
})

describe('Paquets du compte', () => {
  test('ouvrir : pièces décrites, jamais le drapeau d’admin enregistré', () => {
    const p = { xp: xpForLevel(2) }
    const { progress, pieces } = openPackFor(p, { allUnlocked: true, rng: fixed(0.99, 0) })
    assert.ok(!('allUnlocked' in progress))
    assert.ok(pieces.every(x => x.label && x.slot && !x.isNew), 'un admin a tout : doublons')
    const palette = openPackFor({ xp: xpForLevel(2) }, { rng: fixed(0.99, 0.95) }).pieces.find(x => x.slot === 'palette')
    assert.ok(!palette || (palette.avatar && palette.avatarName), 'une palette dit son avatar')
  })

  test('acheter une palette', () => {
    const { progress } = buyPieceFor({ shards: PRICES.commune }, 'palette', 'pulsar:aurore')
    assert.ok(progress.owned.includes('palette:pulsar:aurore'))
    assert.ok(buyPieceFor({}, 'palette', 42).error)
  })
})
