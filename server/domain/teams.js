/**
 * Domaine métier pur - Les équipes (N-04, phase 8).
 *
 * 2 à 4 équipes aux tons de la charte (`rose`, `violet`, `cyan`, `ambre`, dans cet
 * ordre) ; `room.teams` vaut 0 (chacun pour soi), 2, 3 ou 4. L'équipe est portée par
 * le joueur (`player.team`), l'animateur n'en a jamais. Sur chaque extrait, une équipe
 * marque la MEILLEURE réponse de ses membres (le maximum, pas la somme) : une équipe
 * nombreuse n'est pas avantagée. Cumul de la partie dans `room.teamScores`.
 *
 * Aucune dépendance vers room.js (qui importe ce module).
 */

export const TEAM_IDS = ['rose', 'violet', 'cyan', 'ambre'];
export const TEAM_COUNTS = [0, 2, 3, 4];

/** Nombre d'équipes accepté : 0, 2, 3 ou 4 */
export function isValidTeamCount(value) {
  return Number.isInteger(value) && TEAM_COUNTS.includes(value);
}

/** Les équipes en jeu pour un nombre réglé (0 ou invalide = aucune) */
export function activeTeamIds(count) {
  return isValidTeamCount(count) && count >= 2 ? TEAM_IDS.slice(0, count) : [];
}

function animates(player) {
  return player?.isAnimator === true;
}

/** Membres (hors animateur) de chaque équipe active : { rose: [player…], … } */
export function membersOf(players, count) {
  const members = {};
  for (const id of activeTeamIds(count)) members[id] = [];
  for (const player of players || []) {
    if (animates(player) || !(player.team in members)) continue;
    members[player.team].push(player);
  }
  return members;
}

/** L'équipe active qui a le moins de membres (à égalité, la première) */
export function smallestTeam(players, count) {
  const members = membersOf(players, count);
  let best = null;
  for (const id of activeTeamIds(count)) {
    if (best === null || members[id].length < members[best].length) best = id;
  }
  return best;
}

/**
 * Remet les équipes d'aplomb après un réglage, une arrivée ou un changement de rôle :
 * sans équipes, `team` = null pour tous ; l'animateur n'en a pas ; tout joueur sans
 * équipe active rejoint la plus petite. Les joueurs déjà bien placés ne bougent pas.
 */
export function assignTeams(room) {
  if (!room) return;
  const active = activeTeamIds(room.teams);
  for (const player of room.players || []) {
    if (active.length === 0 || animates(player) || !active.includes(player.team)) player.team = null;
  }
  if (active.length === 0) return;
  for (const player of room.players || []) {
    if (animates(player) || player.team) continue;
    player.team = smallestTeam(room.players, room.teams);
  }
}

/** Cumul de la partie remis à zéro (null sans équipes) */
export function resetTeamScores(room) {
  if (!room) return;
  const active = activeTeamIds(room.teams);
  room.teamScores = active.length > 0 ? Object.fromEntries(active.map(id => [id, 0])) : null;
}

/** Cumul diffusé : une entrée par équipe active, null sans équipes */
export function publicTeamScores(room) {
  const active = activeTeamIds(room?.teams);
  if (active.length === 0) return null;
  return Object.fromEntries(active.map(id => [id, room.teamScores?.[id] ?? 0]));
}

/**
 * Points d'un extrait par équipe : pour chaque équipe active, le maximum des points
 * gagnés par un de ses membres (0 si personne n'a marqué).
 */
export function bestPerTeam(players, count, roundPoints) {
  const members = membersOf(players, count);
  const points = {};
  for (const [id, list] of Object.entries(members)) {
    points[id] = list.reduce((best, p) => Math.max(best, Number(roundPoints?.[p.id]) || 0), 0);
  }
  return points;
}

/**
 * Ajoute l'extrait validé au cumul des équipes. Renvoie `{ teamPoints, teamScores }`,
 * ou null sans équipes.
 */
export function scoreTeamRound(room, roundPoints) {
  if (activeTeamIds(room?.teams).length === 0) return null;
  const teamPoints = bestPerTeam(room.players, room.teams, roundPoints);
  const totals = publicTeamScores(room);
  for (const [id, points] of Object.entries(teamPoints)) totals[id] += points;
  room.teamScores = totals;
  return { teamPoints, teamScores: { ...totals } };
}

/**
 * Classement des équipes qui ont au moins un membre : `[{ id, score, rank, members }]`,
 * trié par score (à égalité, dans l'ordre des équipes), rang de compétition (ex æquo =
 * même rang). `memberKey(player)` donne ce qui est rangé dans `members` (l'id par défaut).
 */
export function teamStandings(room, memberKey = player => player.id) {
  const members = membersOf(room?.players, room?.teams);
  const scores = publicTeamScores(room) || {};
  const rows = Object.entries(members)
    .filter(([, list]) => list.length > 0)
    .map(([id, list]) => ({ id, score: scores[id] ?? 0, members: list.map(memberKey) }))
    .sort((a, b) => b.score - a.score || TEAM_IDS.indexOf(a.id) - TEAM_IDS.indexOf(b.id));
  return rows.map(row => ({
    id: row.id,
    score: row.score,
    rank: 1 + rows.filter(other => other.score > row.score).length,
    members: row.members,
  }));
}

/** Au moins deux équipes avec des joueurs (sans équipes : toujours vrai) */
export function teamsReady(room) {
  if (activeTeamIds(room?.teams).length === 0) return true;
  return Object.values(membersOf(room.players, room.teams)).filter(list => list.length > 0).length >= 2;
}

/**
 * Change l'équipe d'un joueur (hors partie). Renvoie `{ ok: true }` ou
 * `{ ok: false, reason }` : NO_TEAMS, INVALID_TEAM, PLAYER_NOT_FOUND, ANIMATOR, PLAYING.
 */
export function setPlayerTeam(room, playerId, team) {
  if (room?.gameState === 'playing') return { ok: false, reason: 'PLAYING' };
  const active = activeTeamIds(room?.teams);
  if (active.length === 0) return { ok: false, reason: 'NO_TEAMS' };
  if (!active.includes(team)) return { ok: false, reason: 'INVALID_TEAM' };
  const player = (room.players || []).find(p => p.id === playerId);
  if (!player) return { ok: false, reason: 'PLAYER_NOT_FOUND' };
  if (animates(player)) return { ok: false, reason: 'ANIMATOR' };
  player.team = team;
  room.updatedAt = Date.now();
  return { ok: true };
}
