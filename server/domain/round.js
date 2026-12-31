/**
 * Domaine métier pur - Règles d'une manche (A-01, A-11).
 *
 * Deux règles de salon :
 * - « rapidité » (`speed`, par défaut côté client) : chaque réponse envoyée est jugée tout
 *   de suite, trois essais par cible (le titre, chaque champ à deviner), des points qui
 *   baissent avec le temps (100 au départ du chrono, 40 à la fin), +20 au premier qui
 *   trouve le titre, 30 par champ à deviner ;
 * - « classique » (`classic`) : la règle d'avant, une réponse modifiable jusqu'au reveal,
 *   +1 par bonne réponse. C'est aussi la règle d'un client qui n'envoie pas de règles.
 *
 * Les points sont calculés au moment de la bonne réponse mais ne s'ajoutent au score
 * qu'à la validation de fin de chrono : le classement ne bouge qu'à la révélation.
 */

import { matchesAnswer } from './answerUtils.js';
import { cleanFields, foundParts, guessKeys, partsOf } from './questionFields.js';
import { isOut, isSurvival, survivalPoints } from './survival.js';

export const MAX_ATTEMPTS = 3;
/** Essais au choix de l'hôte (règle « rapidité ») */
export const ATTEMPT_CHOICES = [1, 3, 5];
export const POINTS_MAX = 100;
export const POINTS_MIN = 40;
export const FIRST_BONUS = 20;
export const FIELD_POINTS = 30;
/** Plafond d'une bonne réponse trouvée après l'apparition de l'indice, à mi-chrono */
export const HINT_CAP = 60;

export const RULE_MODES = ['speed', 'classic'];

/**
 * Manches spéciales (X-02, règle classique seulement) : de temps en temps, une manche
 * change de règle. `steps` (par paliers : 1 s, 3 s puis le reste, 3/2/1 points selon le
 * palier de la dernière modification), `image` (la vidéo floutée, sans le son), `flash`
 * (8 s, 2 points, pas d'indice), `tempo` (« Vitesse folle » : ralenti ou accéléré,
 * `question.rate`, 2 points). Tirées par le serveur au départ de la partie, jamais sur
 * la première manche ni deux de suite.
 */
export const VARIANTS = ['steps', 'image', 'flash', 'tempo'];
export const SPECIAL_RATES = Object.freeze({ never: 0, sometimes: 0.25, often: 0.5 });
export const FLASH_SECONDS = 8;
export const FLASH_POINTS = 2;
export const TEMPO_RATES = [0.5, 2];
export const TEMPO_POINTS = 2;

export const CLASSIC_RULES = Object.freeze({ mode: 'classic', hintAtStart: true, hints: true, typingHelp: true, choices: false, survival: false, artists: false, lastPicks: false, specials: 'never', variants: VARIANTS });

/**
 * Règles reçues d'un client : `mode`, `hintAtStart` (indice dès le début, sinon à
 * mi-chrono), `typingHelp` (autocomplétion). Tout champ absent ou invalide prend la
 * valeur de `fallback`. Renvoie null si `input` n'est pas un objet (payload invalide).
 */
export function normalizeRules(input, fallback = CLASSIC_RULES) {
  if (input === undefined || input === null) return { ...fallback };
  if (typeof input !== 'object' || Array.isArray(input)) return null;
  return {
    mode: RULE_MODES.includes(input.mode) ? input.mode : fallback.mode,
    hintAtStart: typeof input.hintAtStart === 'boolean' ? input.hintAtStart : fallback.hintAtStart,
    // Faux : aucun indice de la partie (retirés des questions au tirage, `withVariants`)
    hints: typeof input.hints === 'boolean' ? input.hints : (fallback.hints ?? true),
    typingHelp: typeof input.typingHelp === 'boolean' ? input.typingHelp : fallback.typingHelp,
    // « Quatre choix » : des titres à choisir au lieu d'écrire, un seul essai (`choices.js`)
    choices: typeof input.choices === 'boolean' ? input.choices : (fallback.choices ?? false),
    // « Survie » : trois vies, sans équipes seulement (`survival.js`)
    survival: typeof input.survival === 'boolean' ? input.survival : (fallback.survival ?? false),
    // « Artistes » : que des chansons, l'artiste à trouver aussi (`artists.js`)
    artists: typeof input.artists === 'boolean' ? input.artists : (fallback.artists ?? false),
    // « Le dernier choisit » le thème, tous les trois extraits (`themePick.js`)
    lastPicks: typeof input.lastPicks === 'boolean' ? input.lastPicks : (fallback.lastPicks ?? false),
    attempts: ATTEMPT_CHOICES.includes(input.attempts) ? input.attempts : (fallback.attempts ?? MAX_ATTEMPTS),
    specials: Object.hasOwn(SPECIAL_RATES, input.specials) ? input.specials : (fallback.specials ?? 'never'),
    variants: Array.isArray(input.variants)
      ? VARIANTS.filter(v => input.variants.includes(v))
      : [...(fallback.variants ?? VARIANTS)],
  };
}

/**
 * Variantes jouables sur cette question : l'image et les paliers veulent une vidéo, et
 * l'image une vidéo qui bouge (`still` : pochette fixe, paroles, rien à deviner à l'œil) ;
 * la vitesse, quelque chose à lire
 */
export function variantsFor(question, allowed) {
  const isVideo = question?.type === 'video' || question?.type === 'youtube';
  return allowed.filter(v => v === 'flash'
    || (v === 'tempo' ? question?.type !== 'image' : isVideo && !(v === 'image' && question.still === true)));
}

/** Pose une variante et ce qui va avec : le chrono de l'éclair, la vitesse de « Vitesse folle » */
export function withVariant(question, variant, random = Math.random) {
  return {
    ...question,
    variant,
    ...(variant === 'flash' ? { timeLimit: FLASH_SECONDS } : {}),
    ...(variant === 'tempo' ? { rate: TEMPO_RATES[Math.floor(random() * TEMPO_RATES.length)] } : {}),
  };
}

/**
 * Tire la variante de chaque manche (copies des questions ; `variant` retiré des autres),
 * dans les deux règles. Une manche éclair prend aussi son chrono (`timeLimit`).
 * Sans indices (`rules.hints` faux), `hint` est retiré des copies.
 */
export function withVariants(questions, rules, random = Math.random) {
  if (!Array.isArray(questions)) return questions;
  const rate = SPECIAL_RATES[rules?.specials] ?? 0;
  const allowed = Array.isArray(rules?.variants) ? rules.variants : [];
  let previous = null;
  return questions.map((question, index) => {
    if (question === null || typeof question !== 'object') return question;
    const { variant: _variant, rate: _rate, ...plain } = question;
    if (rules?.hints === false) delete plain.hint;
    const choices = variantsFor(plain, allowed);
    if (index === 0 || previous || choices.length === 0 || random() >= rate) {
      previous = null;
      return plain;
    }
    previous = choices[Math.floor(random() * choices.length)];
    return withVariant(plain, previous, random);
  });
}

/** Durée du chrono d'une manche (ms) : l'éclair a le sien */
export function guessDurationMs(question, defaultTimeLimit) {
  return (question?.variant === 'flash' ? FLASH_SECONDS : defaultTimeLimit) * 1000;
}

/** Palier (0, 1, 2) à `atMs` d'une manche par paliers : trois tiers du chrono */
export function stepAt(atMs, durationMs) {
  if (!(durationMs > 0)) return 0;
  return Math.min(2, Math.max(0, Math.floor((3 * atMs) / durationMs)));
}

/** Points d'une bonne réponse sur le titre, en règle classique */
export function classicPoints(question, answeredAtMs, durationMs) {
  if (question?.variant === 'flash') return FLASH_POINTS;
  if (question?.variant === 'tempo') return TEMPO_POINTS;
  if (question?.variant === 'steps') return 3 - stepAt(answeredAtMs ?? durationMs, durationMs);
  return 1;
}

/** Essais par cible dans ce salon (3 par défaut) ; un seul quand les titres sont proposés */
export function attemptsOf(room) {
  if (room?.questions?.[room.game?.questionIndex]?.choices) return 1;
  return ATTEMPT_CHOICES.includes(room?.rules?.attempts) ? room.rules.attempts : MAX_ATTEMPTS;
}

export function isSpeedRound(room) {
  return room?.rules?.mode === 'speed';
}

/**
 * Points d'une bonne réponse sur le titre, trouvée `atMs` après le départ du chrono :
 * linéaire de 100 à 40 sur la durée, plafonnée à 60 si l'indice était déjà affiché.
 */
export function speedPoints(atMs, durationMs, { hintShown = false } = {}) {
  const ratio = durationMs > 0 ? Math.min(1, Math.max(0, atMs / durationMs)) : 0;
  const points = Math.round(POINTS_MAX - (POINTS_MAX - POINTS_MIN) * ratio);
  return hintShown ? Math.min(points, HINT_CAP) : points;
}

/** L'indice de la question est-il affiché `atMs` après le départ (A-11) ? */
export function isHintShown(room, question, atMs) {
  if (!question?.hint) return false;
  if (room.rules?.hintAtStart) return false; // affiché dès le début : pas de plafond
  return atMs >= room.game.durationMs / 2;
}

function emptyTarget() {
  return { attempts: 0, found: false };
}

function playerGuesses(game, playerId) {
  game.guesses = game.guesses || {};
  game.guesses[playerId] = game.guesses[playerId] || { main: emptyTarget(), fields: {} };
  return game.guesses[playerId];
}

/** Vue d'une cible pour son joueur : essais restants, trouvée, quand, combien */
function targetView(target, max = MAX_ATTEMPTS) {
  return {
    attemptsLeft: Math.max(0, max - target.attempts),
    found: target.found,
    ...(target.found ? { atMs: target.atMs, points: target.points } : {}),
    // Un artiste sur les deux : ses points sont acquis, l'autre se cherche encore
    ...(!target.found && target.parts ? { points: target.points } : {}),
    ...(target.first ? { first: true } : {}),
  };
}

/** État des essais d'un joueur sur la question en cours (renvoyé à lui seul) */
export function guessStateOf(room, playerId) {
  const game = room?.game;
  if (!game) return null;
  const guesses = game.guesses?.[playerId];
  const question = room.questions?.[game.questionIndex];
  const fields = {};
  for (const key of guessKeys(question)) {
    fields[key] = targetView(guesses?.fields?.[key] ?? emptyTarget(), attemptsOf(room));
  }
  return {
    questionIndex: game.questionIndex,
    main: targetView(guesses?.main ?? emptyTarget(), attemptsOf(room)),
    fields,
  };
}

/**
 * Juge un essai (`field` absent : le titre). Renvoie `{ ok: false, reason }` si l'essai
 * n'est pas recevable (pas de manche en cours, cible déjà trouvée, plus d'essai…),
 * sinon `{ ok: true, correct, attemptsLeft, atMs?, points?, first? }`.
 */
export function submitGuess(room, playerId, text, field = null, now = Date.now()) {
  const game = room?.game;
  if (!game || room.gameState !== 'playing') return { ok: false, reason: 'NOT_PLAYING' };
  if (!isSpeedRound(room)) return { ok: false, reason: 'CLASSIC_RULES' };
  // Ouvert dès le « go » (startedAt posé), même dans la seconde qui précède le départ : les
  // clients lancent l'extrait à sa réception. Un essai de cette seconde compte à 0 s.
  if (!game.startedAt) return { ok: false, reason: 'NOT_STARTED' };
  if (game.validatedAnswers?._validated) return { ok: false, reason: 'ROUND_OVER' };
  const player = room.players.find(p => p.id === playerId);
  if (!player) return { ok: false, reason: 'UNKNOWN_PLAYER' };
  // L'animateur ne joue pas (DR-10)
  if (player.isAnimator === true) return { ok: false, reason: 'ANIMATOR' };

  const question = room.questions?.[game.questionIndex];
  if (!question) return { ok: false, reason: 'NOT_PLAYING' };
  const trimmed = typeof text === 'string' ? text.trim() : '';
  if (!trimmed) return { ok: false, reason: 'EMPTY' };

  if (question.choices && !question.choices.includes(trimmed)) return { ok: false, reason: 'UNKNOWN_CHOICE' };

  let expected = null;
  if (field) {
    if (!guessKeys(question).includes(field)) return { ok: false, reason: 'UNKNOWN_FIELD' };
    expected = cleanFields(question.fields)[field];
  }

  const guesses = playerGuesses(game, playerId);
  const target = field ? (guesses.fields[field] = guesses.fields[field] || emptyTarget()) : guesses.main;
  const max = attemptsOf(room);
  if (target.found) return { ok: false, reason: 'ALREADY_FOUND', ...targetView(target, max) };
  if (target.attempts >= max) return { ok: false, reason: 'NO_ATTEMPT_LEFT', ...targetView(target, max) };

  target.attempts += 1;
  // Dernier texte envoyé : montré à la révélation (« ta réponse »)
  if (field) {
    game.fieldAnswers = game.fieldAnswers || {};
    game.fieldAnswers[playerId] = { ...game.fieldAnswers[playerId], [field]: trimmed };
  } else {
    game.answers[playerId] = trimmed;
  }

  const fresh = field
    ? foundParts(field, trimmed, expected).filter(part => !target.parts?.includes(part))
    : [];
  const correct = field ? fresh.length > 0 : matchesAnswer(trimmed, question);
  if (field && correct) target.parts = [...(target.parts ?? []), ...fresh];
  if (field && correct && target.parts.length < partsOf(field, expected).length) {
    target.points = FIELD_POINTS / 2;
    // Un nom juste ne coûte pas d'essai : même avec un seul, l'autre artiste reste à trouver
    target.attempts -= 1;
  } else if (correct) {
    const atMs = Math.max(0, Math.min(now - game.startedAt, game.durationMs));
    target.found = true;
    target.atMs = atMs;
    if (field) {
      target.points = FIELD_POINTS;
    } else {
      const someoneFound = Object.values(game.guesses).some(g => g !== guesses && g.main.found);
      target.first = !someoneFound;
      target.points = speedPoints(atMs, game.durationMs, { hintShown: isHintShown(room, question, atMs) })
        + (target.first ? FIRST_BONUS : 0);
      // « Survie » : on garde ses vies, pas de points à annoncer
      if (isSurvival(room)) delete target.points;
    }
  }
  room.updatedAt = now;
  return { ok: true, correct, ...targetView(target, max) };
}

/**
 * Tous les joueurs connectés en ont fini avec la question : titre et champs trouvés,
 * ou plus d'essai (en classique, seulement avec « Quatre choix » : chacun a choisi). La manche peut alors s'arrêter sans attendre la fin du chrono.
 */
export function everyoneDone(room) {
  const game = room?.game;
  const question = room?.questions?.[game?.questionIndex];
  const speed = isSpeedRound(room);
  if (!game || (!speed && !question?.choices)) return false;
  const keys = guessKeys(question);
  // L'animateur ne joue pas (DR-10), un éliminé ne joue plus pour les vies : on ne les attend pas
  const connected = room.players.filter(p => p.connected !== false && p.isAnimator !== true && !isOut(p));
  if (connected.length === 0) return false;
  if (!speed) return connected.every(p => Boolean(game.answers[p.id]));
  const max = attemptsOf(room);
  const done = target => !!target && (target.found || target.attempts >= max);
  return connected.every(p => {
    const g = game.guesses?.[p.id];
    return done(g?.main) && keys.every(key => done(g?.fields?.[key]));
  });
}

/**
 * Fin de chrono en règle « rapidité » : totalise les points déjà calculés.
 * Même forme de résultat que la validation classique, plus `roundPoints` et `foundAt`.
 */
export function totalizeSpeedRound(room) {
  const game = room.game;
  const validatedAnswers = {};
  const validatedFields = {};
  const correctPlayers = [];
  const roundPoints = {};
  const foundAt = {};
  for (const [playerId, g] of Object.entries(game.guesses || {})) {
    validatedAnswers[playerId] = g.main.found;
    const fieldResults = {};
    for (const [key, target] of Object.entries(g.fields)) fieldResults[key] = target.found || (target.parts ? 0.5 : false);
    if (Object.keys(fieldResults).length > 0) validatedFields[playerId] = fieldResults;
    const player = room.players.find(p => p.id === playerId);
    const gained = isSurvival(room) ? survivalPoints(player, g.main.found) : (g.main.found ? g.main.points : 0)
      + Object.values(g.fields).reduce((sum, t) => sum + (t.points ?? 0), 0);
    roundPoints[playerId] = gained;
    if (g.main.found) foundAt[playerId] = g.main.atMs;
    if (player) {
      player.score += gained;
      if (g.main.found) correctPlayers.push(player);
    }
  }
  // L'instant de chaque bonne réponse est gardé par validateAnswers (recordRound, R-14)
  return { validatedAnswers, validatedFields, correctPlayers, roundPoints, foundAt };
}
