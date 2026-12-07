/**
 * Domaine métier pur - La progression d'un compte : expérience, niveau, succès, et ce
 * qu'ils débloquent pour l'avatar (personnage, fond, cadre, accessoire, titre).
 *
 * Seul le serveur calcule (à la fin d'une partie, depuis `room.roundHistory`) : le client
 * ne peut rien s'attribuer. Un compte sans progression part de `emptyProgress()`.
 *
 * Progress = { xp, games, wins, podiums, found, fastFinds, perfectGames, teamWins,
 *              bestMs, foundByCategory: { [thème]: n }, achievements: { [id]: date ISO } }
 * Look     = { bg, frame, accessory, title, character?, chibi? } (ids du catalogue ; `character` :
 *            le personnage 2D, voir `character.js` ; absent = l'emoji du compte ; `chibi` :
 *            l'avatar chibi qui le remplace à l'affichage, voir `chibi.js`, derrière son drapeau)
 */

import { CHARACTER, CHARACTER_SLOTS, DEFAULT_CHARACTER, findCharacterItem, normalizeCharacter, seededCharacter } from './character.js';
import { checkChibi, chibiCatalogue, chibiEnabled, normalizeChibi } from './chibi.js';

/** Une trouvaille « rapide » (succès Réflexes) et « éclair » */
export const FAST_MS = 3000;
export const LIGHTNING_MS = 2000;
/** Une partie « sans faute » compte au moins ce nombre d'extraits */
export const PERFECT_MIN_EXTRACTS = 5;

export const XP = {
  GAME: 20,
  FOUND: 10,
  FAST: 5,
  WIN: 25,
  PODIUM: 10,
};

/** Expérience cumulée pour atteindre le niveau `level` (1 → 0, 2 → 100, 3 → 300, 4 → 600…) */
export function xpForLevel(level) {
  return 50 * (level - 1) * level;
}

export function levelOf(xp) {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level += 1;
  return level;
}

/** Où en est-on du niveau courant : `{ level, xp, from, to }` */
export function levelProgress(xp) {
  const level = levelOf(xp);
  return { level, xp, from: xpForLevel(level), to: xpForLevel(level + 1) };
}

export function emptyProgress() {
  return {
    xp: 0, games: 0, wins: 0, podiums: 0, found: 0, fastFinds: 0, perfectGames: 0,
    teamWins: 0, bestMs: null, foundByCategory: {}, achievements: {},
  };
}

/** Une progression lue sur disque, complétée et nettoyée */
export function normalizeProgress(progress) {
  const base = emptyProgress();
  if (!progress || typeof progress !== 'object') return base;
  const out = { ...base };
  for (const key of ['xp', 'games', 'wins', 'podiums', 'found', 'fastFinds', 'perfectGames', 'teamWins']) {
    if (Number.isFinite(progress[key]) && progress[key] >= 0) out[key] = Math.floor(progress[key]);
  }
  if (Number.isFinite(progress.bestMs) && progress.bestMs >= 0) out.bestMs = progress.bestMs;
  if (progress.foundByCategory && typeof progress.foundByCategory === 'object') {
    for (const [k, v] of Object.entries(progress.foundByCategory)) if (Number.isFinite(v) && v > 0) out.foundByCategory[k] = v;
  }
  if (progress.achievements && typeof progress.achievements === 'object') {
    for (const [k, v] of Object.entries(progress.achievements)) if (typeof v === 'string') out.achievements[k] = v;
  }
  return out;
}

const catCount = (p, cat) => p.foundByCategory[cat] || 0;

/**
 * Les succès. `test(progress, game)` : `game` est le bilan de la partie qui vient de
 * finir (certains succès se jouent sur une seule partie).
 */
export const ACHIEVEMENTS = [
  { id: 'premiere-partie', name: 'Première partie', description: 'Finir une partie.', test: p => p.games >= 1 },
  { id: 'dans-le-mille', name: 'Dans le mille', description: 'Trouver un premier extrait.', test: p => p.found >= 1 },
  { id: 'eclair', name: 'Éclair', description: 'Trouver un extrait en moins de 2 secondes.', test: (p, g) => g.bestMs !== null && g.bestMs < LIGHTNING_MS },
  { id: 'premiere-victoire', name: 'Première victoire', description: 'Finir premier d’une partie.', test: p => p.wins >= 1 },
  { id: 'sans-faute', name: 'Sans faute', description: `Trouver tous les extraits d’une partie (${PERFECT_MIN_EXTRACTS} au moins).`, test: p => p.perfectGames >= 1 },
  { id: 'esprit-d-equipe', name: 'Esprit d’équipe', description: 'Gagner une partie en équipe.', test: p => p.teamWins >= 1 },
  { id: 'habitue', name: 'Habitué', description: 'Finir 10 parties.', test: p => p.games >= 10 },
  { id: 'reflexes', name: 'Réflexes', description: 'Trouver 25 extraits en moins de 3 secondes.', test: p => p.fastFinds >= 25 },
  { id: 'oreille-affutee', name: 'Oreille affûtée', description: 'Trouver 100 extraits.', test: p => p.found >= 100 },
  { id: 'champion', name: 'Champion', description: 'Gagner 10 parties.', test: p => p.wins >= 10 },
  { id: 'pilier', name: 'Pilier des soirées', description: 'Finir 50 parties.', test: p => p.games >= 50 },
  { id: 'juke-box', name: 'Juke-box', description: 'Trouver 25 chansons.', test: p => catCount(p, 'chansons') >= 25 },
  { id: 'otaku', name: 'Otaku', description: 'Trouver 25 animes.', test: p => catCount(p, 'animes') >= 25 },
  { id: 'cinephile', name: 'Cinéphile', description: 'Trouver 25 films.', test: p => catCount(p, 'films') >= 25 },
  { id: 'seriephile', name: 'Sériephile', description: 'Trouver 25 séries.', test: p => catCount(p, 'series') >= 25 },
  { id: 'manette-d-or', name: 'Manette d’or', description: 'Trouver 25 jeux vidéo.', test: p => catCount(p, 'jeux') >= 25 },
];

const ACHIEVEMENT_BY_ID = new Map(ACHIEVEMENTS.map(a => [a.id, a]));

/**
 * Ce que l'avatar peut porter. `unlock` : `{ level }` ou `{ achievement }` ; sans
 * `unlock`, libre. Les personnages libres sont ceux des réglages (12 emoji).
 * Les titres sont les noms des succès : un succès débloque son titre.
 */
export const COSMETICS = {
  base: [
    ...[
      ['🎮', 'Manette'], ['🎧', 'Casque'], ['🎤', 'Micro'], ['🎸', 'Guitare'], ['🎬', 'Clap de cinéma'],
      ['📺', 'Télévision'], ['🤖', 'Robot'], ['👾', 'Monstre'], ['🐱', 'Chat'], ['🦊', 'Renard'],
      ['🐼', 'Panda'], ['🐉', 'Dragon'],
    ].map(([emoji, label]) => ({ id: emoji, label, emoji })),
    { id: '🦄', label: 'Licorne', emoji: '🦄', unlock: { level: 3 } },
    { id: '🐙', label: 'Pieuvre', emoji: '🐙', unlock: { level: 5 } },
    { id: '🧙', label: 'Mage', emoji: '🧙', unlock: { level: 8 } },
    { id: '🛸', label: 'Soucoupe', emoji: '🛸', unlock: { level: 12 } },
    { id: '🦖', label: 'Dinosaure', emoji: '🦖', unlock: { achievement: 'habitue' } },
    { id: '🦁', label: 'Lion', emoji: '🦁', unlock: { achievement: 'champion' } },
    { id: '🥷', label: 'Ninja', emoji: '🥷', unlock: { achievement: 'reflexes' } },
  ],
  bg: [
    { id: 'aucun', label: 'Aucun' },
    { id: 'rose', label: 'Rose' },
    { id: 'violet', label: 'Violet', unlock: { level: 2 } },
    { id: 'cyan', label: 'Cyan', unlock: { level: 3 } },
    { id: 'ambre', label: 'Ambre', unlock: { level: 4 } },
    { id: 'vert', label: 'Vert', unlock: { level: 6 } },
    { id: 'aurore', label: 'Aurore', unlock: { level: 10 } },
  ],
  frame: [
    { id: 'aucun', label: 'Aucun' },
    { id: 'neon', label: 'Néon', unlock: { level: 2 } },
    { id: 'pointille', label: 'Pointillé', unlock: { achievement: 'habitue' } },
    { id: 'double', label: 'Double', unlock: { level: 5 } },
    { id: 'or', label: 'Or', unlock: { achievement: 'premiere-victoire' } },
    { id: 'arc-en-ciel', label: 'Arc-en-ciel', unlock: { achievement: 'sans-faute' } },
  ],
  accessory: [
    { id: 'aucun', label: 'Aucun', emoji: null },
    { id: 'etoile', label: 'Étoile', emoji: '⭐', unlock: { achievement: 'dans-le-mille' } },
    { id: 'eclair', label: 'Éclair', emoji: '⚡', unlock: { achievement: 'eclair' } },
    { id: 'casque', label: 'Casque', emoji: '🎧', unlock: { level: 3 } },
    { id: 'couronne', label: 'Couronne', emoji: '👑', unlock: { achievement: 'premiere-victoire' } },
    { id: 'flamme', label: 'Flamme', emoji: '🔥', unlock: { achievement: 'reflexes' } },
    { id: 'trophee', label: 'Trophée', emoji: '🏆', unlock: { achievement: 'champion' } },
    { id: 'coeur', label: 'Cœur', emoji: '💜', unlock: { achievement: 'esprit-d-equipe' } },
  ],
  title: [
    { id: 'aucun', label: 'Aucun' },
    ...ACHIEVEMENTS.map(a => ({ id: a.id, label: a.name, unlock: { achievement: a.id } })),
  ],
};

export const LOOK_SLOTS = ['bg', 'frame', 'accessory', 'title'];
const ANNOUNCED_LOOK_SLOTS = ['bg', 'frame', 'title'];
export const DEFAULT_LOOK = { bg: 'aucun', frame: 'aucun', accessory: 'aucun', title: 'aucun' };

export function isUnlocked(item, progress) {
  const unlock = item?.unlock;
  if (!unlock) return true;
  // Un admin a toutes les pièces (`progressFor`)
  if (progress?.allUnlocked) return true;
  if (unlock.level) return levelOf(progress?.xp ?? 0) >= unlock.level;
  if (unlock.achievement) return Boolean(progress?.achievements?.[unlock.achievement]);
  return false;
}

/** « Niveau 3 », « Succès Champion » : ce qu'il faut pour débloquer */
export function unlockHint(item) {
  if (!item?.unlock) return null;
  if (item.unlock.level) return `Niveau ${item.unlock.level}`;
  const achievement = ACHIEVEMENT_BY_ID.get(item.unlock.achievement);
  return achievement ? `Succès « ${achievement.name} »` : null;
}

function findItem(slot, id) {
  return COSMETICS[slot]?.find(item => item.id === id) ?? null;
}

/** Un personnage qui se débloque (pas un des libres) */
export function isGatedBase(emoji) {
  return Boolean(findItem('base', emoji)?.unlock);
}

/** Personnage débloqué pour ce compte ? */
export function isBaseAllowed(emoji, progress) {
  const item = findItem('base', emoji);
  return Boolean(item && isUnlocked(item, progress));
}

/**
 * Un look demandé : chaque case doit exister et être débloquée. Renvoie le look
 * complet (cases absentes gardées depuis `current`) ou `{ error }`.
 */
export function checkLook(requested, current, progress) {
  if (!requested || typeof requested !== 'object' || Array.isArray(requested)) return { error: 'Avatar invalide.' };
  const look = { ...DEFAULT_LOOK, ...(current || {}) };
  for (const slot of LOOK_SLOTS) {
    if (requested[slot] === undefined) continue;
    const item = findItem(slot, requested[slot]);
    if (!item) return { error: 'Avatar invalide.' };
    if (!isUnlocked(item, progress)) return { error: `Pas encore débloqué : ${unlockHint(item)}.` };
    look[slot] = item.id;
  }
  if (requested.character !== undefined) {
    const checked = checkCharacter(requested.character, look.character, progress);
    if (checked.error) return checked;
    if (checked.character) look.character = checked.character;
    else delete look.character;
  }
  if (requested.chibi !== undefined) {
    if (!chibiEnabled()) return { error: 'Les avatars chibi ne sont pas encore ouverts.' };
    const checked = checkChibi(requested.chibi);
    if (checked.error) return checked;
    if (checked.chibi) look.chibi = checked.chibi;
    else delete look.chibi;
  }
  return { look };
}

/**
 * Le personnage demandé (`null` = revenir à l'emoji) : chaque case doit exister et être
 * débloquée ; les cases absentes gardent `current`, sinon le personnage par défaut.
 */
export function checkCharacter(requested, current, progress) {
  if (requested === null) return { character: null };
  if (typeof requested !== 'object' || Array.isArray(requested)) return { error: 'Personnage invalide.' };
  const character = { ...DEFAULT_CHARACTER, ...(normalizeCharacter(current) || {}) };
  for (const [slot, id] of Object.entries(requested)) {
    if (!CHARACTER_SLOTS.includes(slot)) return { error: 'Personnage invalide.' };
    const item = findCharacterItem(slot, id);
    if (!item) return { error: 'Personnage invalide.' };
    // Une pièce déjà portée reste portable (rien ne se reperd), une nouvelle doit être débloquée
    if (character[slot] !== id && !isUnlocked(item, progress)) {
      return { error: `Pas encore débloqué : ${unlockHint(item)}.` };
    }
    character[slot] = id;
  }
  return { character };
}

/** Ce que les autres voient : ids du fond et du cadre, l'emoji de l'accessoire, le texte du titre */
export function toPublicLook(look, { seed } = {}) {
  const full = { ...DEFAULT_LOOK, ...(look || {}) };
  // Un compte a toujours un personnage : sans choix, celui tiré de son id
  if (seed && !normalizeCharacter(full.character)) full.character = seededCharacter(seed);
  const accessory = findItem('accessory', full.accessory);
  const title = findItem('title', full.title);
  const pub = {
    bg: findItem('bg', full.bg) ? full.bg : 'aucun',
    frame: findItem('frame', full.frame) ? full.frame : 'aucun',
    accessory: accessory?.emoji ?? null,
    title: title && title.id !== 'aucun' ? title.label : null,
    character: normalizeCharacter(full.character),
  };
  // absent sans chibi ; drapeau éteint : le chibi reste enregistré mais personne ne le voit
  const chibi = chibiEnabled() ? normalizeChibi(full.chibi) : null;
  if (chibi) pub.chibi = chibi;
  return pub.bg === 'aucun' && pub.frame === 'aucun' && !pub.accessory && !pub.title && !pub.character && !pub.chibi ? null : pub;
}

function categoriesOf(question) {
  const raw = question?.category;
  if (typeof raw === 'string') return [raw];
  if (Array.isArray(raw)) return raw.filter(c => typeof c === 'string');
  return [];
}

/**
 * Le bilan d'une partie pour un joueur, depuis le salon : extraits trouvés, temps,
 * thèmes, rang (rang de compétition parmi les classés), victoire d'équipe.
 * `teamRanks` : `{ [équipe]: rang }` (vide sans équipes).
 */
export function gameSummaryFor(room, player, teamRanks = {}) {
  const rounds = room.roundHistory || [];
  const classed = (room.players || []).filter(p => p.isAnimator !== true);
  const score = player.score || 0;
  const rank = 1 + classed.filter(p => (p.score || 0) > score).length;
  const summary = {
    extracts: rounds.length, found: 0, fastFinds: 0, bestMs: null, foundByCategory: {},
    rank, players: classed.length, score,
    teamWin: Boolean(player.team && teamRanks[player.team] === 1 && Object.keys(teamRanks).length > 1),
  };
  for (const round of rounds) {
    if (!(round.found || []).includes(player.id)) continue;
    summary.found += 1;
    const ms = round.foundAt?.[player.id];
    if (Number.isFinite(ms)) {
      if (ms < FAST_MS) summary.fastFinds += 1;
      if (summary.bestMs === null || ms < summary.bestMs) summary.bestMs = Math.round(ms);
    }
    for (const cat of categoriesOf(room.questions?.[round.questionIndex])) {
      summary.foundByCategory[cat] = (summary.foundByCategory[cat] || 0) + 1;
    }
  }
  return summary;
}

/**
 * Ajoute une partie à la progression. Renvoie `{ progress, gained }` :
 * `gained = { xp, levelBefore, level, achievements: [{ id, name, description }], unlocked: [{ slot, id, label, emoji? }] }`.
 */
export function applyGame(progressIn, summary, now = new Date().toISOString()) {
  const before = normalizeProgress(progressIn);
  const p = normalizeProgress(progressIn);
  const won = summary.rank === 1 && summary.score > 0 && summary.players > 1;
  const podium = summary.rank <= 3 && summary.score > 0 && summary.players > 1;
  const perfect = summary.extracts >= PERFECT_MIN_EXTRACTS && summary.found === summary.extracts;

  const xp = XP.GAME + XP.FOUND * summary.found + XP.FAST * summary.fastFinds + (won ? XP.WIN : podium ? XP.PODIUM : 0);
  p.xp += xp;
  p.games += 1;
  p.found += summary.found;
  p.fastFinds += summary.fastFinds;
  if (won) p.wins += 1;
  if (podium) p.podiums += 1;
  if (perfect) p.perfectGames += 1;
  if (summary.teamWin) p.teamWins += 1;
  if (summary.bestMs !== null && (p.bestMs === null || summary.bestMs < p.bestMs)) p.bestMs = summary.bestMs;
  for (const [cat, n] of Object.entries(summary.foundByCategory)) p.foundByCategory[cat] = (p.foundByCategory[cat] || 0) + n;

  const achievements = [];
  for (const a of ACHIEVEMENTS) {
    if (p.achievements[a.id]) continue;
    if (a.test(p, summary)) {
      p.achievements[a.id] = now;
      achievements.push({ id: a.id, name: a.name, description: a.description });
    }
  }

  const unlocked = [];
  // L'emoji (personnage et accessoire) a laissé la place au personnage 2D : on n'annonce
  // plus que ses pièces et son décor (fond, cadre, titre)
  const shelves = [
    ...ANNOUNCED_LOOK_SLOTS.map(slot => [slot, COSMETICS[slot]]),
    ...CHARACTER_SLOTS.map(slot => [slot, CHARACTER[slot]]),
  ];
  for (const [slot, items] of shelves) {
    for (const item of items) {
      if (item.unlock && !isUnlocked(item, before) && isUnlocked(item, p)) {
        unlocked.push({ slot, id: item.id, label: item.label, ...(item.emoji ? { emoji: item.emoji } : {}) });
      }
    }
  }
  return {
    progress: p,
    gained: { xp, levelBefore: levelOf(before.xp), level: levelOf(p.xp), achievements, unlocked },
  };
}

/**
 * La progression qui décide des pièces d'un compte : la sienne, et tout débloqué pour un
 * admin (`allUnlocked`, jamais enregistré : niveau et succès restent les vrais).
 */
export function unlockProgressOf(progressIn, { allUnlocked = false } = {}) {
  const p = normalizeProgress(progressIn);
  return allUnlocked ? { ...p, allUnlocked: true } : p;
}

/** La vue « Profil » de la progression : niveau, succès, catalogue avec ce qui est débloqué */
export function toPublicProgress(progressIn, look, { allUnlocked = false } = {}) {
  const p = unlockProgressOf(progressIn, { allUnlocked });
  const describe = items => items.map(item => ({
    id: item.id,
    label: item.label,
    ...(item.emoji !== undefined ? { emoji: item.emoji } : {}),
    unlocked: isUnlocked(item, p),
    ...(item.unlock ? { hint: unlockHint(item) } : {}),
  }));
  const slot = name => describe(COSMETICS[name]);
  return {
    ...levelProgress(p.xp),
    stats: { games: p.games, wins: p.wins, podiums: p.podiums, found: p.found, bestMs: p.bestMs },
    achievements: ACHIEVEMENTS.map(a => ({
      id: a.id, name: a.name, description: a.description, unlockedAt: p.achievements[a.id] ?? null,
    })),
    catalog: { base: slot('base'), bg: slot('bg'), frame: slot('frame'), accessory: slot('accessory'), title: slot('title') },
    character: Object.fromEntries(CHARACTER_SLOTS.map(name => [name, describe(CHARACTER[name])])),
    look: { ...DEFAULT_LOOK, ...(look || {}), character: normalizeCharacter(look?.character), chibi: chibiEnabled() ? normalizeChibi(look?.chibi) : null },
    // null : drapeau éteint, le Profil ne propose pas de chibi
    chibi: chibiEnabled() ? chibiCatalogue() : null,
  };
}
