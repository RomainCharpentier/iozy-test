/**
 * Domaine métier pur - Les soirées enregistrées (N-02, phase 7 « La mémoire »).
 *
 * Une soirée = les parties d'un même salon. On garde les scores et le juste/faux de
 * chaque extrait, jamais le texte d'une réponse fausse (Q-09). Les participants portent
 * une clé propre à la soirée (publique) ; `deviceKey` / `accountKey` (empreintes) ne
 * sortent jamais. « Effacer mon nom » remplace le nom, l'avatar, et retire les clés.
 *
 * Evening = { id, roomCode, title, startedAt, updatedAt, participants, games }
 * Participant = { key, name, avatar, look?, deviceKey?, accountKey?, erased? } (`look` : son visage
 *   ce soir-là, absent des soirées d'avant le 2026-12-29 et des joueurs sans compte)
 * Game = { endedAt, mode, rules?, source, questionCount, ranking, extracts }
 */
import { randomUUID } from 'node:crypto';
import { questionKey } from './bank.js';
import { DEFAULT_AVATAR } from './room.js';
import { isSurvival } from './survival.js';
import { teamStandings } from './teams.js';

export const ERASED_NAME = 'Invité';
export const TITLE_MAX = 60;
export const DEFAULT_RETENTION_DAYS = 365;
const DAY_MS = 24 * 60 * 60 * 1000;

/** « Soirée du 4 décembre » (heure de Paris) ; « 1er » le premier du mois */
export function defaultEveningTitle(date) {
  const parts = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' })
    .formatToParts(new Date(date));
  const day = parts.find(p => p.type === 'day')?.value ?? '';
  const month = parts.find(p => p.type === 'month')?.value ?? '';
  return `Soirée du ${day === '1' ? '1er' : day} ${month}`;
}

/** Titre saisi : 1 à 60 caractères après trim, sinon null */
export function normalizeEveningTitle(title) {
  if (typeof title !== 'string') return null;
  const trimmed = title.trim();
  return trimmed.length >= 1 && trimmed.length <= TITLE_MAX ? trimmed : null;
}

/** Durée de conservation en jours (`EVENING_RETENTION_DAYS`, 365 par défaut) */
export function retentionDays(env = process.env) {
  const raw = Number(env.EVENING_RETENTION_DAYS);
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_RETENTION_DAYS;
}

export function isExpired(evening, now, days) {
  const updated = Date.parse(evening?.updatedAt);
  return !Number.isFinite(updated) || now - updated > days * DAY_MS;
}

/** Rang de compétition : les égalités partagent le rang (1, 1, 3) */
export function competitionRanking(entries) {
  const sorted = [...entries].sort((a, b) => b.score - a.score);
  return sorted.map(entry => ({
    ...entry,
    rank: 1 + sorted.filter(other => other.score > entry.score).length,
  }));
}

/** Les thèmes d'une question, tels quels (texte ou liste de textes) */
function categoryOf(question) {
  const raw = question?.category;
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw)) return raw.filter(c => typeof c === 'string');
  return null;
}

/**
 * Clé de soirée de chaque joueur du salon (créée au premier passage, gardée en mémoire
 * dans `room.eveningParticipantKeys`) : un même joueur reste un seul participant.
 */
export function ensureParticipantKeys(room) {
  room.eveningParticipantKeys = room.eveningParticipantKeys || {};
  for (const player of room.players) {
    if (!room.eveningParticipantKeys[player.id]) room.eveningParticipantKeys[player.id] = randomUUID();
  }
  return room.eveningParticipantKeys;
}

/**
 * Ce que la partie qui vient de finir laisse dans la soirée, à partir du salon.
 * Renvoie `{ participants, game, stats }` : `stats` sert aux statistiques d'extraits.
 */
export function buildGameRecord(room, endedAt) {
  const keys = ensureParticipantKeys(room);
  const participants = room.players.map(player => ({
    key: keys[player.id],
    name: player.name,
    avatar: player.avatar || DEFAULT_AVATAR,
    ...(player.look ? { look: player.look } : {}),
    ...(player.deviceKey ? { deviceKey: player.deviceKey } : {}),
    ...(player.accountKey ? { accountKey: player.accountKey } : {}),
  }));

  // L'animateur n'est pas classé (DR-10)
  const classed = room.players.filter(p => p.isAnimator !== true);
  const classedIds = new Set(classed.map(p => p.id));
  const ranking = competitionRanking(classed.map(p => ({ participant: keys[p.id], score: p.score || 0 })))
    .map(({ participant, score, rank }) => ({ participant, score, rank }));

  const extracts = [];
  const stats = [];
  const rounds = [...(room.roundHistory || [])].sort((a, b) => a.questionIndex - b.questionIndex);
  for (const round of rounds) {
    const question = room.questions?.[round.questionIndex];
    if (!question) continue;
    const foundIds = (round.found || []).filter(id => classedIds.has(id));
    const timed = foundIds
      .map(id => ({ id, ms: round.foundAt?.[id] }))
      .filter(entry => typeof entry.ms === 'number' && Number.isFinite(entry.ms));
    const fastest = timed.length > 0 ? timed.reduce((best, entry) => (entry.ms < best.ms ? entry : best)) : null;
    const key = questionKey(question);
    extracts.push({
      questionKey: key,
      answer: question.answer,
      category: categoryOf(question),
      foundBy: foundIds.map(id => keys[id]),
      fastest: fastest ? { participant: keys[fastest.id], ms: Math.round(fastest.ms) } : null,
    });
    // Avec « Quatre choix », on trouve bien plus souvent : la difficulté mesurée serait faussée
    if (!question.choices) stats.push({ questionKey: key, players: round.seated ? round.seated.filter(id => classedIds.has(id)).length : classed.length, found: foundIds.length, foundMs: timed.map(e => e.ms) });
  }

  const categories = Array.isArray(room.categories) ? room.categories.filter(c => typeof c === 'string') : [];
  const game = {
    endedAt,
    mode: room.rules?.mode === 'speed' ? 'speed' : 'classic',
    // Ce qui nomme le jeu joué (Survie, Quatre choix, Artistes, Folie)
    rules: {
      survival: isSurvival(room),
      choices: room.rules?.choices === true,
      artists: room.rules?.artists === true,
      specials: room.rules?.specials ?? 'never',
      variants: room.rules?.variants ?? [],
    },
    source: { categories },
    questionCount: room.questions?.length ?? 0,
    ranking,
    extracts,
  };
  // Équipes (N-04) : leur classement, membres en clés de participant
  const teams = teamStandings(room, player => keys[player.id]);
  if (teams.length > 0) game.teams = teams;
  return { participants, game, stats };
}

/**
 * Ajoute une partie à une soirée (nouvelle si `evening` est null) ; renvoie la soirée.
 * Participants fusionnés par clé : nom, avatar et clés suivent le salon, sauf pour un
 * participant effacé, qui le reste.
 */
export function applyGameToEvening(evening, { id, roomCode, startedAt, participants, game }) {
  const base = evening || {
    id,
    roomCode,
    title: defaultEveningTitle(startedAt),
    startedAt,
    updatedAt: game.endedAt,
    participants: [],
    games: [],
  };
  const merged = [...base.participants];
  for (const incoming of participants) {
    const index = merged.findIndex(p => p.key === incoming.key);
    if (index < 0) {
      merged.push(incoming);
    } else if (!merged[index].erased) {
      merged[index] = incoming;
    }
  }
  return { ...base, participants: merged, games: [...base.games, game], updatedAt: game.endedAt };
}

/** Le participant de cet appareil ou de ce compte, sinon null */
export function findMe(evening, { deviceKey = null, accountKey = null } = {}) {
  if (!deviceKey && !accountKey) return null;
  return evening.participants.find(p =>
    !p.erased && ((deviceKey && p.deviceKey === deviceKey) || (accountKey && p.accountKey === accountKey))
  ) ?? null;
}

function publicName(participant) {
  return participant?.erased ? ERASED_NAME : participant?.name ?? ERASED_NAME;
}

function publicAvatar(participant) {
  return participant?.erased ? DEFAULT_AVATAR : participant?.avatar || DEFAULT_AVATAR;
}

/** Son visage : jamais celui d'un effacé ; null (sans compte, vieille soirée) = l'« Invité » */
function publicLook(participant) {
  return participant?.erased ? null : participant?.look ?? null;
}

/** Cumul de la soirée : points, victoires (1re place avec des points), parties jouées */
export function eveningStandings(evening) {
  const byKey = new Map(evening.participants.map(p => [p.key, p]));
  const totals = new Map();
  for (const game of evening.games) {
    for (const entry of game.ranking || []) {
      const total = totals.get(entry.participant) || { points: 0, wins: 0, games: 0 };
      total.points += entry.score || 0;
      total.games += 1;
      if (entry.rank === 1 && entry.score > 0) total.wins += 1;
      totals.set(entry.participant, total);
    }
  }
  return [...totals.entries()]
    .map(([key, total]) => ({
      participant: key,
      name: publicName(byKey.get(key)),
      avatar: publicAvatar(byKey.get(key)),
      look: publicLook(byKey.get(key)),
      ...total,
    }))
    .sort((a, b) => b.points - a.points || b.wins - a.wins || a.name.localeCompare(b.name, 'fr'));
}

/** Fiche publique : jamais de deviceKey, d'accountKey ni de questionKey */
export function toPublicEvening(evening) {
  return {
    id: evening.id,
    title: evening.title,
    startedAt: evening.startedAt,
    updatedAt: evening.updatedAt,
    participants: evening.participants.map(p => ({ key: p.key, name: publicName(p), avatar: publicAvatar(p), look: publicLook(p) })),
    standings: eveningStandings(evening),
    games: evening.games.map(game => ({
      endedAt: game.endedAt,
      mode: game.mode,
      ...(game.rules ? { rules: game.rules } : {}),
      source: game.source,
      questionCount: game.questionCount,
      ranking: game.ranking,
      // Partie en équipes (N-04) : membres en clés de participant, comme `ranking`
      ...(Array.isArray(game.teams) && game.teams.length > 0 ? { teams: game.teams } : {}),
      extracts: (game.extracts || []).map(({ answer, category, foundBy, fastest }) => ({ answer, category, foundBy, fastest })),
    })),
  };
}

/** Combien de visages une ligne de « Mes soirées » montre */
const FACES_MAX = 5;

/** Une ligne de « Mes soirées » ; `me.rank` : null pour qui n'a pas été classé (animateur), ou si personne n'a marqué */
export function toEveningSummary(evening, me) {
  const standings = eveningStandings(evening);
  const [best] = standings;
  const mine = standings.find(s => s.participant === me.key);
  return {
    id: evening.id,
    title: evening.title,
    startedAt: evening.startedAt,
    updatedAt: evening.updatedAt,
    games: evening.games.length,
    players: evening.participants.length,
    winner: best && best.points > 0 ? { name: best.name, avatar: best.avatar } : null,
    faces: standings.slice(0, FACES_MAX).map(s => s.look),
    me: {
      key: me.key,
      name: publicName(me),
      rank: mine && best.points > 0 ? 1 + standings.filter(s => s.points > mine.points).length : null,
      won: Boolean(mine) && mine.points > 0 && mine.points === best.points,
    },
  };
}

/** « Effacer mon nom » dans une soirée ; renvoie `{ evening, changed }` */
export function eraseFromEvening(evening, identity) {
  let changed = false;
  const participants = evening.participants.map(p => {
    const matches = (identity.deviceKey && p.deviceKey === identity.deviceKey)
      || (identity.accountKey && p.accountKey === identity.accountKey);
    if (!matches) return p;
    changed = true;
    return { key: p.key, name: ERASED_NAME, avatar: DEFAULT_AVATAR, erased: true };
  });
  return { evening: changed ? { ...evening, participants } : evening, changed };
}
