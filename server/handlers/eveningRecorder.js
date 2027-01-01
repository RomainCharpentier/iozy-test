/**
 * Ce qu'une fin de partie laisse sur disque (phase 7 « La mémoire ») : la soirée
 * enregistrée (N-02) et les statistiques des extraits joués (D-02).
 *
 * `rememberFinishedGame(room)` est synchrone pour ce qui compte avant `game:end` :
 * `room.eveningId` existe dès la première fin. Les écritures suivent, sans jamais
 * retarder la partie ; une erreur est journalisée.
 */
import { randomUUID } from 'node:crypto';
import { buildGameRecord } from '../domain/evening.js';
import { addGameToEvening } from '../infrastructure/eveningRepository.js';
import { recordExtractStats } from '../infrastructure/extractStatsRepository.js';
import { recordGameForAccount } from '../infrastructure/accountRepository.js';
import { gameSummaryFor } from '../domain/progress.js';

const pending = new Set();

function track(promise) {
  pending.add(promise);
  promise.finally(() => pending.delete(promise));
}

/** Attend les écritures en cours (tests) */
export async function flushMemoryWrites() {
  while (pending.size > 0) await Promise.allSettled([...pending]);
}

/** Une partie passée sans jouer un seul extrait ne laisse rien */
const wasPlayed = room => room?.roundHistory?.length > 0;

export function rememberFinishedGame(room) {
  if (!wasPlayed(room)) return;
  if (!room.eveningId) room.eveningId = randomUUID();
  const endedAt = new Date().toISOString();
  let record;
  try {
    record = buildGameRecord(room, endedAt);
  } catch (error) {
    console.error('[soirée] Partie non enregistrée', error);
    return;
  }
  const startedAt = new Date(room.createdAt || Date.now()).toISOString();
  track(
    addGameToEvening({
      id: room.eveningId,
      roomCode: room.code,
      startedAt,
      participants: record.participants,
      game: record.game,
    }).catch(error => console.error('[soirée] Écriture impossible', error))
  );
  track(
    recordExtractStats(record.stats, endedAt).catch(error =>
      console.error('[difficulté] Statistiques non enregistrées', error)
    )
  );
}

/**
 * La progression des comptes (expérience, succès, objets d'avatar) : chaque joueur
 * classé qui a un compte reçoit, sur son socket, `account:progress` avec ce qu'il a gagné.
 * `teams` : le classement des équipes de `game:end` (vide sans équipes).
 */
export function awardProgress(io, room, teams = []) {
  if (!wasPlayed(room)) return;
  // Une équipe ne « gagne » que seule en tête et avec des points
  const leaders = teams.filter(t => t.rank === 1);
  const teamRanks = leaders.length === 1 && leaders[0].score > 0
    ? Object.fromEntries(teams.map(t => [t.id, t.rank]))
    : {};
  for (const player of room.players) {
    if (!player.accountId || player.isAnimator === true) continue;
    const summary = gameSummaryFor(room, player, teamRanks);
    track(
      recordGameForAccount(player.accountId, summary)
        .then(gained => {
          if (gained && player.socketId) io.to(player.socketId).emit('account:progress', gained);
        })
        .catch(error => console.error('[progression] Non enregistrée', error))
    );
  }
}
