/**
 * Domaine métier pur - Difficulté des extraits (D-02, phase 7).
 *
 * Chaque fin de partie ajoute aux statistiques d'un extrait joué (`extract-stats.json`,
 * par `bank.questionKey`) : `plays` (parties), `players` (joueurs classés qui l'ont
 * entendu), `found` (ceux qui ont trouvé le titre), et, à la rapidité, `foundMsTotal` /
 * `foundTimed` (temps des bonnes réponses). Rien sur les réponses elles-mêmes.
 */

export const DIFFICULTY_LEVELS = ['mixed', 'easy', 'expert'];
export const DEFAULT_DIFFICULTY = 'mixed';

/** Sous ce nombre de joueurs, l'extrait n'est pas classé */
export const MIN_PLAYERS_FOR_LABEL = 5;
export const EASY_RATE = 0.6;
export const EXPERT_RATE = 0.4;

export function isValidDifficulty(value) {
  return DIFFICULTY_LEVELS.includes(value);
}

function count(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * `{ plays, rate, avgMs, label, flags }` d'une statistique (absente = jamais joué).
 * `rate` = trouvés / joueurs (null sans joueur) ; `label` null sous 5 joueurs.
 */
export function difficultyOf(stat) {
  const plays = count(stat?.plays);
  const players = count(stat?.players);
  const found = Math.min(count(stat?.found), players);
  const timed = count(stat?.foundTimed);
  const rate = players > 0 ? found / players : null;
  const avgMs = timed > 0 ? Math.round(count(stat?.foundMsTotal) / timed) : null;

  let label = null;
  if (players >= MIN_PLAYERS_FOR_LABEL) {
    if (rate >= EASY_RATE) label = 'facile';
    else if (rate < EXPERT_RATE) label = 'expert';
    else label = 'moyen';
  }

  const flags = [];
  if (rate === 1 && avgMs !== null && avgMs < 3000 && plays >= 3) flags.push('trop-facile');
  if (players > 0 && found === 0 && plays >= 5) flags.push('introuvable');

  return { plays, rate, avgMs, label, flags };
}

/**
 * Rang de tirage d'un extrait pour une difficulté demandée : 0 = le niveau voulu,
 * 1 = pas encore classé, 2 = les autres. null pour `mixed` (tirage actuel).
 * `stats` : `{ [questionKey]: stat }`.
 */
export function difficultyRanks(stats, difficulty) {
  if (difficulty !== 'easy' && difficulty !== 'expert') return null;
  const wanted = difficulty === 'easy' ? 'facile' : 'expert';
  const ranks = {};
  for (const [key, stat] of Object.entries(stats || {})) {
    const { label } = difficultyOf(stat);
    ranks[key] = label === null ? 1 : label === wanted ? 0 : 2;
  }
  return ranks;
}

/** Rang d'un extrait (clé absente des statistiques = pas encore classé) */
export function rankOf(ranks, key) {
  if (!ranks || key == null) return 0;
  return Object.prototype.hasOwnProperty.call(ranks, key) ? ranks[key] : 1;
}

/**
 * Ajoute une partie terminée aux statistiques (renvoie un nouvel objet).
 * `extracts` : `[{ questionKey, found, players, foundMs: [ms…] }]`.
 */
export function applyGameToStats(stats, extracts, playedAt) {
  const next = { ...(stats || {}) };
  for (const extract of extracts) {
    if (extract.questionKey == null) continue;
    const current = next[extract.questionKey] || {};
    const timed = (extract.foundMs || []).filter(ms => typeof ms === 'number' && Number.isFinite(ms) && ms >= 0);
    next[extract.questionKey] = {
      plays: count(current.plays) + 1,
      players: count(current.players) + extract.players,
      found: count(current.found) + extract.found,
      foundMsTotal: count(current.foundMsTotal) + timed.reduce((sum, ms) => sum + ms, 0),
      foundTimed: count(current.foundTimed) + timed.length,
      lastPlayedAt: playedAt,
    };
  }
  return next;
}
