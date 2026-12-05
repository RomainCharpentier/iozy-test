/**
 * Progression d'un compte (calcul pur) : niveaux, bilan d'une partie, succès, objets
 * débloqués, look vérifié.
 */
import { test, describe } from 'node:test'
import assert from 'node:assert'
import {
  DEFAULT_LOOK, XP, applyGame, checkLook, emptyProgress, gameSummaryFor, isBaseAllowed, isGatedBase, levelOf,
  levelProgress, normalizeProgress, toPublicLook, toPublicProgress, xpForLevel,
} from './progress.js'
import { CHARACTER, CHARACTER_SLOTS, DEFAULT_CHARACTER, seededCharacter } from './character.js'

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
    assert.deepStrictEqual(normalizeProgress(null), emptyProgress())
  })
})

describe('Une partie', () => {
  test('première partie perdue sans rien trouver : expérience de base et un succès', () => {
    const { progress, gained } = applyGame(null, summary(), 'T')
    assert.strictEqual(gained.xp, XP.GAME)
    assert.strictEqual(progress.games, 1)
    assert.deepStrictEqual(gained.achievements.map(a => a.id), ['premiere-partie'])
    assert.strictEqual(progress.achievements['premiere-partie'], 'T')
    // « Première partie » débloque son titre
    assert.ok(gained.unlocked.some(u => u.slot === 'title' && u.id === 'premiere-partie'))
  })

  test('victoire rapide : expérience, succès, couronne, cadre or', () => {
    const { progress, gained } = applyGame(null, summary({
      found: 2, fastFinds: 2, bestMs: 1500, rank: 1, score: 200, foundByCategory: { films: 2 },
    }))
    assert.strictEqual(gained.xp, XP.GAME + 2 * XP.FOUND + 2 * XP.FAST + XP.WIN)
    const ids = gained.achievements.map(a => a.id)
    for (const id of ['premiere-partie', 'dans-le-mille', 'eclair', 'premiere-victoire']) assert.ok(ids.includes(id), id)
    assert.ok(!ids.includes('sans-faute'), 'deux extraits ne font pas un sans-faute')
    const unlocked = gained.unlocked.map(u => `${u.slot}:${u.id}`)
    for (const key of ['frame:or', 'title:eclair', 'iris:amethyste', 'hair:pique', 'headwear:etoile']) assert.ok(unlocked.includes(key), key)
    assert.ok(!unlocked.some(key => key.startsWith('accessory:') || key.startsWith('base:')), 'plus d’emoji annoncé')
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

  test('sans faute dès 5 extraits, montée de niveau et personnage débloqué', () => {
    const { gained } = applyGame({ xp: 280 }, summary({ extracts: 5, found: 5 }))
    assert.ok(gained.achievements.some(a => a.id === 'sans-faute'))
    assert.strictEqual(gained.levelBefore, 2)
    assert.strictEqual(gained.level, 3)
    assert.ok(gained.unlocked.some(u => u.slot === 'hair' && u.id === 'tresse'))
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

  test('look : verrouillé refusé avec l’indice, inconnu refusé, cases gardées', () => {
    const p = normalizeProgress({ xp: 0 })
    assert.match(checkLook({ bg: 'violet' }, null, p).error, /Niveau 2/)
    assert.match(checkLook({ frame: 'or' }, null, p).error, /Première victoire/)
    assert.strictEqual(checkLook({ bg: 'inconnu' }, null, p).error, 'Avatar invalide.')
    assert.strictEqual(checkLook('rose', null, p).error, 'Avatar invalide.')
    const ok = checkLook({ bg: 'rose' }, { frame: 'neon' }, p)
    assert.deepStrictEqual(ok.look, { bg: 'rose', frame: 'neon', accessory: 'aucun', title: 'aucun' })
  })

  test('look public : emoji et texte, null si rien', () => {
    assert.strictEqual(toPublicLook(null), null)
    assert.strictEqual(toPublicLook({ bg: 'aucun' }), null)
    assert.deepStrictEqual(toPublicLook({ bg: 'cyan', frame: 'or', accessory: 'couronne', title: 'champion' }), {
      bg: 'cyan', frame: 'or', accessory: '👑', title: 'Champion', character: null,
    })
    assert.deepStrictEqual(toPublicLook({ bg: 'bidon', accessory: 'bidon', title: 'eclair' }), {
      bg: 'aucun', frame: 'aucun', accessory: null, title: 'Éclair', character: null,
    })
  })

  test('vue Profil : catalogue avec débloqué et indice, succès datés', () => {
    const view = toPublicProgress({ xp: 120, games: 1, achievements: { 'premiere-partie': 'T' } }, { bg: 'violet' })
    assert.strictEqual(view.level, 2)
    assert.strictEqual(view.stats.games, 1)
    assert.strictEqual(view.achievements.find(a => a.id === 'premiere-partie').unlockedAt, 'T')
    assert.strictEqual(view.achievements.find(a => a.id === 'champion').unlockedAt, null)
    const cyan = view.catalog.bg.find(i => i.id === 'cyan')
    assert.deepStrictEqual([cyan.unlocked, cyan.hint], [false, 'Niveau 3'])
    assert.strictEqual(view.catalog.bg.find(i => i.id === 'violet').unlocked, true)
    assert.strictEqual(view.look.bg, 'violet')
    assert.strictEqual(view.look.frame, 'aucun')
  })
})

describe('Personnage 2D', () => {
  const lvl = n => ({ ...emptyProgress(), xp: xpForLevel(n) });

  test('création : pièces libres, cases absentes par défaut', () => {
    const { look } = checkLook({ character: { hair: 'long', skin: 'cacao' } }, null, emptyProgress());
    assert.deepStrictEqual(look.character, { ...DEFAULT_CHARACTER, hair: 'long', skin: 'cacao' });
  });

  test('verrouillé refusé avec l’indice, inconnu refusé, case inconnue refusée', () => {
    assert.deepStrictEqual(checkLook({ character: { hairColor: 'rose' } }, null, emptyProgress()), { error: 'Pas encore débloqué : Niveau 2.' });
    assert.deepStrictEqual(checkLook({ character: { headwear: 'couronne' } }, null, lvl(20)), { error: 'Pas encore débloqué : Succès « Champion ».' });
    assert.ok(checkLook({ character: { hair: 'crete' } }, null, lvl(20)).error);
    assert.ok(checkLook({ character: { nez: 'long' } }, null, lvl(20)).error);
    assert.ok(checkLook({ character: 'long' }, null, lvl(20)).error);
    assert.ok(checkLook({ character: { hairColor: 'rose' } }, null, lvl(2)).look);
  });

  test('une pièce déjà portée reste portable ; null revient à l’emoji', () => {
    const current = { ...DEFAULT_LOOK, character: { ...DEFAULT_CHARACTER, hairColor: 'rose' } };
    const { look } = checkLook({ character: { hair: 'carre', hairColor: 'rose' } }, current, emptyProgress());
    assert.strictEqual(look.character.hairColor, 'rose');
    assert.strictEqual(checkLook({ character: null }, current, emptyProgress()).look.character, undefined);
  });

  test('public : le personnage complet, même sans fond ni cadre ; abîmé → complété', () => {
    const pub = toPublicLook({ character: { hair: 'pique', skin: 'inconnu' } });
    assert.strictEqual(pub.character.hair, 'pique');
    assert.strictEqual(pub.character.skin, DEFAULT_CHARACTER.skin);
    assert.strictEqual(toPublicLook({ character: 'x' }), null);
  });

  test('compte sans personnage : des pièces libres tirées de son id, toujours les mêmes', () => {
    const a = seededCharacter('compte-a');
    assert.deepStrictEqual(a, seededCharacter('compte-a'));
    for (const slot of CHARACTER_SLOTS) {
      assert.ok(CHARACTER[slot].some(i => i.id === a[slot] && !i.unlock), slot);
    }
    const seen = new Set(['b', 'c', 'd', 'e', 'f', 'g'].map(s => JSON.stringify(seededCharacter(s))));
    assert.ok(seen.size > 1, 'des comptes différents ne se ressemblent pas tous');
    assert.deepStrictEqual(toPublicLook(null, { seed: 'compte-a' }).character, a);
    assert.strictEqual(toPublicLook(null), null, 'sans graine (invité) : rien');
  });

  test('chaque case a au moins une pièce libre, et sa valeur par défaut est libre', () => {
    for (const slot of CHARACTER_SLOTS) {
      const item = CHARACTER[slot].find(i => i.id === DEFAULT_CHARACTER[slot]);
      assert.ok(item && !item.unlock, slot);
      assert.strictEqual(new Set(CHARACTER[slot].map(i => i.id)).size, CHARACTER[slot].length, `${slot} : ids uniques`);
    }
  });

  test('vue Profil : catalogue du personnage ; une montée de niveau annonce ses pièces', () => {
    const view = toPublicProgress(emptyProgress(), null);
    assert.strictEqual(view.look.character, null);
    const rose = view.character.hairColor.find(i => i.id === 'rose');
    assert.deepStrictEqual([rose.unlocked, rose.hint], [false, 'Niveau 2']);
    const { gained } = applyGame({ ...emptyProgress(), xp: 95 }, { extracts: 1, found: 0, fastFinds: 0, bestMs: null, foundByCategory: {}, rank: 1, players: 1, score: 0, teamWin: false });
    assert.ok(gained.unlocked.some(u => u.slot === 'hairColor' && u.id === 'rose'));
  });
});
