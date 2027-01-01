/**
 * Domaine métier pur - La progression d'un compte : expérience, niveau, succès, et ce
 * qu'ils débloquent pour l'avatar (fond, cadre, accessoire, titre).
 *
 * Seul le serveur calcule (à la fin d'une partie, depuis `room.roundHistory`) : le client
 * ne peut rien s'attribuer. Un compte sans progression part de `emptyProgress()`.
 *
 * Progress = { xp, games, wins, podiums, found, fastFinds, perfectGames, teamWins,
 *              bestMs, foundByCategory: { [thème]: n }, achievements: { [id]: date ISO },
 *              owned: ['bg:cyan', …], shards, packsOpened } (les paquets : `packs.js`)
 * Look     = { bg, frame, effect, title, chibi? } (ids du catalogue ; `chibi` : l'avatar,
 *            voir `chibi.js` ; absent = celui tiré de l'id du compte)
 */

import { kindOfCategory } from './answerDictionary.js';
import { checkChibi, chibiCatalogue, normalizeChibi, seededChibi } from './chibi.js';
import {
  CHARACTERS, HIDDEN, ODDS, PRICES, SHARDS, buyPiece, describePiece, normalizeOwned, openPack, owns, packsOf, pieceKey,
  rarityOf,
} from './packs.js';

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
    teamWins: 0, bestMs: null, foundByCategory: {}, achievements: {}, owned: [], shards: 0, packsOpened: 0, gifts: 0,
    // Personnages à gagner : absent d'une progression d'avant le 2026-12-31, qui les a tous
    roster: true,
  };
}

/** Une progression lue sur disque, complétée et nettoyée */
export function normalizeProgress(progress) {
  const base = emptyProgress();
  if (!progress || typeof progress !== 'object') return { ...base, owned: [...CHARACTERS] };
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
  for (const key of ['shards', 'packsOpened', 'gifts']) {
    if (Number.isFinite(progress[key]) && progress[key] >= 0) out[key] = Math.floor(progress[key]);
  }
  out.owned = normalizeOwned(progress.owned, { level: levelOf(out.xp), achievements: out.achievements });
  if (progress.roster !== true) out.owned = [...new Set([...out.owned, ...CHARACTERS])];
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
 * Fonds, cadres et effets sortent des paquets (`packs.js`) : pas d'`unlock`, on les possède ou non.
 * Un effet est animé par le client autour du chibi (`components/avatar/ChibiEffect`).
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
    { id: 'rose', label: 'Club' },
    { id: 'violet', label: 'Studio' },
    { id: 'ambre', label: 'Disquaire' },
    { id: 'cyan', label: 'Toits' },
    { id: 'vert', label: 'Arcade' },
    { id: 'aurore', label: 'Grande scène' },
  ],
  frame: [
    { id: 'aucun', label: 'Aucun' },
    { id: 'neon', label: 'Néon' },
    { id: 'pointille', label: 'Pointillé' },
    { id: 'double', label: 'Double' },
    { id: 'or', label: 'Or' },
    { id: 'arc-en-ciel', label: 'Arc-en-ciel' },
  ],
  effect: [
    { id: 'aucun', label: 'Aucun' },
    { id: 'ondes', label: 'Ondes' },
    { id: 'halo', label: 'Halo' },
    { id: 'eclats', label: 'Éclats' },
    { id: 'egaliseur', label: 'Égaliseur' },
    { id: 'projecteur', label: 'Projecteur' },
    { id: 'prisme', label: 'Prisme' },
  ],
  title: [
    { id: 'aucun', label: 'Aucun' },
    ...ACHIEVEMENTS.map(a => ({ id: a.id, label: a.name, unlock: { achievement: a.id } })),
  ],
};

export const LOOK_SLOTS = ['bg', 'frame', 'effect', 'title'];
/** Les cases dont les pièces sortent des paquets */
const PACK_LOOK_SLOTS = ['bg', 'frame', 'effect'];
export const DEFAULT_LOOK = { bg: 'aucun', frame: 'aucun', effect: 'aucun', title: 'aucun' };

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

const NOT_OWNED = 'Cette pièce n’est pas encore à toi : elle sort des paquets, ou s’échange contre des éclats.';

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
  for (const slot of LOOK_SLOTS) if (!findItem(slot, look[slot])) look[slot] = 'aucun';
  // Les accessoires d'avant (emoji, puis une case de lunettes) sont retirés le 2026-12-07 :
  // les lunettes viennent avec certaines palettes (des skins), propres à chaque personnage
  delete look.accessory;
  for (const slot of LOOK_SLOTS) {
    if (requested[slot] === undefined) continue;
    const item = findItem(slot, requested[slot]);
    if (!item) return { error: 'Avatar invalide.' };
    if (PACK_LOOK_SLOTS.includes(slot)) {
      if (!owns(progress, pieceKey(slot, item.id))) return { error: NOT_OWNED };
    } else if (!isUnlocked(item, progress)) return { error: `Pas encore débloqué : ${unlockHint(item)}.` };
    look[slot] = item.id;
  }
  // Le personnage 2D d'avant les chibis (retiré le 2026-12-07) disparaît au premier changement
  delete look.character;
  if (requested.chibi !== undefined) {
    const checked = checkChibi(requested.chibi);
    if (checked.error) return checked;
    const { avatar, palette, chroma } = checked.chibi ?? {};
    // le skin et le chroma posé dessus : chacun doit être à soi
    if ([palette, chroma].some(id => id && !owns(progress, pieceKey('palette', `${avatar}:${id}`)))) {
      return { error: NOT_OWNED };
    }
    if (checked.chibi) look.chibi = checked.chibi;
    else delete look.chibi;
  }
  return { look };
}

/**
 * Ce que les autres voient : ids du fond et du cadre, le texte du titre,
 * le chibi. Un compte (`seed` = son id) a toujours un chibi : sans choix, celui tiré de son id.
 */
export function toPublicLook(look, { seed } = {}) {
  const full = { ...DEFAULT_LOOK, ...(look || {}) };
  const title = findItem('title', full.title);
  const pub = {
    bg: findItem('bg', full.bg) ? full.bg : 'aucun',
    frame: findItem('frame', full.frame) ? full.frame : 'aucun',
    title: title && title.id !== 'aucun' ? title.label : null,
    chibi: normalizeChibi(full.chibi) ?? (seed ? seededChibi(seed) : null),
  };
  return pub.bg === 'aucun' && pub.frame === 'aucun' && !pub.title && !pub.chibi ? null : pub;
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
    // Openings et endings comptent comme « animes » (succès Otaku), Disney comme « films » (Cinéphile), dessins animés comme « series »,
    // films animés comme « films », YouTubeurs comme « chansons »
    const cats = categoriesOf(room.questions?.[round.questionIndex]).map(c => (kindOfCategory(c) === 'anime' ? 'animes' : c).replace(/^(disney|films-animes)$/, 'films').replace(/^dessins-animes$/, 'series').replace(/^youtubeurs$/, 'chansons'));
    for (const cat of new Set(cats)) {
      summary.foundByCategory[cat] = (summary.foundByCategory[cat] || 0) + 1;
    }
  }
  return summary;
}

/**
 * Ajoute une partie à la progression. Renvoie `{ progress, gained }` :
 * `gained = { xp, levelBefore, level, achievements: [{ id, name, description }], packs }` (`packs` :
 * paquets gagnés par cette partie, un par niveau et un par succès).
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

  const levelBefore = levelOf(before.xp);
  const level = levelOf(p.xp);
  return {
    progress: p,
    gained: { xp, levelBefore, level, achievements, packs: level - levelBefore + achievements.length },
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

/** Une pièce de paquet vue du Profil : possédée, rareté et prix en éclats (null pour une pièce de départ) */
function pieceView(p, key) {
  const rarity = rarityOf(key);
  return { unlocked: owns(p, key), rarity, price: rarity ? PRICES[rarity] : null };
}

/** La vue « Profil » de la progression : niveau, succès, paquets, catalogue avec ce qui est à soi */
export function toPublicProgress(progressIn, look, { allUnlocked = false } = {}) {
  const p = unlockProgressOf(progressIn, { allUnlocked });
  const describe = (name, items) => items.map(item => ({
    id: item.id,
    label: item.label,
    ...(item.emoji !== undefined ? { emoji: item.emoji } : {}),
    ...(PACK_LOOK_SLOTS.includes(name)
      ? pieceView(p, pieceKey(name, item.id))
      : { unlocked: isUnlocked(item, p), ...(item.unlock ? { hint: unlockHint(item) } : {}) }),
  }));
  const slot = name => describe(name, COSMETICS[name]);
  const level = levelOf(p.xp);
  return {
    ...levelProgress(p.xp),
    packs: packsOf(p, level),
    shards: p.shards,
    rules: { odds: ODDS, shards: SHARDS, prices: PRICES },
    stats: { games: p.games, wins: p.wins, podiums: p.podiums, found: p.found, bestMs: p.bestMs, byTheme: { ...p.foundByCategory } },
    achievements: ACHIEVEMENTS.map(a => ({
      id: a.id, name: a.name, description: a.description, unlockedAt: p.achievements[a.id] ?? null,
    })),
    catalog: {
      base: slot('base'), bg: slot('bg'), frame: slot('frame'), effect: slot('effect'), title: slot('title'),
    },
    look: {
      ...Object.fromEntries(LOOK_SLOTS.map(s => [s, findItem(s, look?.[s]) ? look[s] : DEFAULT_LOOK[s]])),
      chibi: normalizeChibi(look?.chibi),
    },
    chibi: chibiCatalogue().map(avatar => ({
      ...avatar,
      // Une pièce masquée n'est montrée qu'à qui l'a
      palettes: avatar.palettes
        .map(palette => ({ ...palette, key: pieceKey('palette', `${avatar.id}:${palette.id}`) }))
        .filter(({ key }) => !HIDDEN.has(key) || owns(p, key))
        .map(({ key, ...palette }) => ({ ...palette, ...pieceView(p, key) })),
    })),
  };
}

const labelOf = (slot, id) => findItem(slot, id)?.label ?? null;
/** Ce qu'on enregistre : jamais le drapeau d'admin (`allUnlocked`) */
const stored = ({ allUnlocked, ...progress }) => progress;

/**
 * Ouvre un paquet du compte : `{ progress (à enregistrer), pieces: [{ slot, id, label, rarity,
 * isNew, shards, avatar?, avatarName? }] }` ou `{ error }`. `rng` injectable (tests).
 */
export function openPackFor(progressIn, { allUnlocked = false, rng } = {}) {
  const p = unlockProgressOf(progressIn, { allUnlocked });
  const opened = openPack(p, levelOf(p.xp), rng);
  if (opened.error) return opened;
  return {
    progress: stored(opened.progress),
    pieces: opened.pieces.map(({ key, ...rest }) => ({ ...describePiece(key, labelOf), ...rest })),
  };
}

/** Échange des éclats contre une pièce (`slot` : bg, frame, effect ou palette ; une palette : `avatar:palette`) */
export function buyPieceFor(progressIn, slot, id, { allUnlocked = false } = {}) {
  if (typeof slot !== 'string' || typeof id !== 'string') return { error: 'Pièce inconnue.' };
  const bought = buyPiece(unlockProgressOf(progressIn, { allUnlocked }), pieceKey(slot, id));
  return bought.error ? bought : { progress: stored(bought.progress) };
}
