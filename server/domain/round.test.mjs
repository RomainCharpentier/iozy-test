import { test, describe } from 'node:test';
import assert from 'node:assert';
import { withVariants, normalizeRules, classicPoints, guessDurationMs, FLASH_SECONDS, VARIANTS } from './round.js';
import { startGame, storeAnswer, validateAnswers, nextQuestion } from './game.js';
import { createRoom, addPlayer } from './room.js';

const videos = n => Array.from({ length: n }, (_, i) => ({ id: `q${i}`, answer: `Titre ${i}`, type: 'video', timeLimit: 20 }));
const classic = (specials, variants = VARIANTS) => ({ mode: 'classic', hintAtStart: false, typingHelp: true, specials, variants });

describe('Manches spéciales (X-02)', () => {
  test('jamais sur la première manche ni deux de suite', () => {
    // random toujours 0 : chaque manche qui le peut devient spéciale
    const drawn = withVariants(videos(6), classic('often'), () => 0);
    assert.deepStrictEqual(drawn.map(q => q.variant ?? null), [null, 'steps', null, 'steps', null, 'steps']);
  });

  test('« Jamais » ou aucune variante cochée : aucune manche spéciale', () => {
    for (const rules of [classic('never'), classic('often', [])]) {
      assert.ok(withVariants(videos(6), rules, () => 0).every(q => !q.variant));
    }
  });

  test('la rapidité a aussi ses manches spéciales', () => {
    const drawn = withVariants(videos(6), { ...classic('often', ['flash']), mode: 'speed' }, () => 0);
    assert.strictEqual(drawn[1].variant, 'flash');
  });

  test('sans indices, aucune question ne garde le sien', () => {
    const withHints = videos(3).map(q => ({ ...q, hint: 'Ninja' }));
    assert.ok(withVariants(withHints, { ...classic('never'), hints: false }).every(q => q.hint === undefined));
    assert.strictEqual(withVariants(withHints, classic('never'))[0].hint, 'Ninja');
    assert.strictEqual(withHints[0].hint, 'Ninja'); // la banque n'est pas touchée
  });

  test('une variante tirée la partie d\'avant ne reste pas', () => {
    const drawn = withVariants([{ ...videos(1)[0], variant: 'flash' }], classic('never'));
    assert.strictEqual(drawn[0].variant, undefined);
  });

  test('l\'éclair a son chrono ; l\'image et les paliers veulent une vidéo', () => {
    const [, flash] = withVariants(videos(2), classic('often', ['flash']), () => 0);
    assert.strictEqual(flash.variant, 'flash');
    assert.strictEqual(flash.timeLimit, FLASH_SECONDS);
    assert.strictEqual(guessDurationMs(flash, 20), FLASH_SECONDS * 1000);
    const audio = [{ id: 'a', type: 'audio' }, { id: 'b', type: 'audio' }];
    assert.strictEqual(withVariants(audio, classic('often', ['image', 'steps']), () => 0)[1].variant, undefined);
  });

  test('une vidéo à l\'image fixe n\'a jamais la manche à l\'image, mais garde les paliers', () => {
    const still = videos(6).map(q => ({ ...q, still: true }));
    for (let i = 0; i < 50; i++) {
      assert.ok(withVariants(still, classic('often', ['image']), Math.random).every(q => !q.variant));
      assert.ok(withVariants(still, classic('often', ['image', 'steps']), Math.random).every(q => q.variant !== 'image'));
    }
    assert.strictEqual(withVariants(still, classic('often', ['image', 'steps']), () => 0)[1].variant, 'steps');
  });

  test('vitesse folle : une vitesse tirée, sur tout ce qui se lit, 2 points', () => {
    const only = classic('often', ['tempo']);
    const rates = new Set(Array.from({ length: 60 }, () => withVariants(videos(2), only, Math.random)[1].rate));
    assert.deepStrictEqual([...rates].filter(Boolean).sort(), [0.5, 2]);
    const medias = type => [{ id: 'a', type }, { id: 'b', type }];
    assert.strictEqual(withVariants(medias('audio'), only, () => 0)[1].variant, 'tempo');
    assert.strictEqual(withVariants(medias('image'), only, () => 0)[1].variant, undefined);
    // Une vitesse de la partie d'avant ne reste pas
    assert.strictEqual(withVariants([{ ...videos(1)[0], variant: 'tempo', rate: 2 }], only)[0].rate, undefined);
    assert.strictEqual(classicPoints({ variant: 'tempo', rate: 2 }, 1000, 20000), 2);
  });

  test('règles reçues : fréquence et variantes inconnues écartées', () => {
    const rules = normalizeRules({ mode: 'classic', specials: 'parfois', variants: ['image', 'envers'] });
    assert.strictEqual(rules.specials, 'never');
    assert.deepStrictEqual(rules.variants, ['image']);
    assert.strictEqual(normalizeRules({ specials: 'often' }).specials, 'often');
  });

  test('points du titre : 3, 2, 1 selon le palier ; 2 à l\'éclair ; 1 sinon', () => {
    const steps = { variant: 'steps' };
    assert.deepStrictEqual([0, 6000, 7000, 13000, 14000, 19999].map(t => classicPoints(steps, t, 20000)), [3, 3, 2, 2, 1, 1]);
    assert.strictEqual(classicPoints({ variant: 'flash' }, 1000, 8000), 2);
    assert.strictEqual(classicPoints({}, 1000, 20000), 1);
  });

  test('partie : la réponse gardée au premier palier vaut 3 points, modifiée plus tard 1', () => {
    const room = createRoom('ABC123', 'p1', 's1', 'Léa', ['series'], 20);
    addPlayer(room, 'p2', 's2', 'Romain');
    room.rules = classic('often', ['steps']);
    startGame(room, videos(2).map(q => ({ ...q, answer: 'How I Met Your Mother' })), 20);
    room.questions[1] = { ...room.questions[1], variant: 'steps' }; // le tirage est aléatoire
    nextQuestion(room);
    room.game.startedAt = Date.now() - 2000; // premier palier
    storeAnswer(room, 's1', 'How I met your mother');
    storeAnswer(room, 's2', 'Friends');
    room.game.startedAt = Date.now() - 15000; // troisième palier
    storeAnswer(room, 's2', 'How I met your mother');
    storeAnswer(room, 's1', 'How I met your mother'); // renvoi identique (reconnexion, pause) : palier gardé
    const result = validateAnswers(room);
    assert.deepStrictEqual(result.roundPoints, { p1: 3, p2: 1 });
    assert.deepStrictEqual(room.players.map(p => p.score), [3, 1]);
  });
});
