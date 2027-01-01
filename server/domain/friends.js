/**
 * Amis (2026-12-21) : chaque compte garde la liste des comptes qu'il a ajoutés
 * (`account.friends`, des id). Deux comptes qui se sont ajoutés l'un l'autre sont amis :
 * chacun voit alors le salon où l'autre joue et peut le rejoindre sans lien. Un ajout
 * sans retour est une demande ; il ne montre rien. Pur, ne mute rien.
 */
import { levelOf, normalizeProgress, toPublicLook } from './progress.js';
import { isRoomFull } from './room.js';

export const FRIENDS_MAX = 100;

const card = account => ({
  pseudo: account.pseudo,
  look: toPublicLook(account.look, { seed: account.id }),
  level: levelOf(normalizeProgress(account.progress).xp),
});

/** Le salon où joue un compte connecté, ou null */
function roomOf(accountId, rooms) {
  const room = rooms.find(r => r.players.some(p => p.accountId === accountId && p.connected !== false));
  return room
    ? { code: room.code, phase: room.gameState, players: room.players.length, full: isRoomFull(room) }
    : null;
}

/** Une invitation tient un quart d'heure : au-delà, l'ami a joué sans toi */
export const INVITE_TTL_MS = 15 * 60_000;

/**
 * Ce que voit `me` : ses amis (`mutual` faux = demande envoyée, sans salon) et les
 * demandes reçues. `invitedBy` : les id de ceux qui l'invitent (« invited » seulement s'ils sont dans
 * un salon où `me` n'est pas déjà). Ceux qui sont dans un salon d'abord, puis les amis, puis par pseudo.
 */
export function friendsView(me, accounts, rooms, invitedBy = new Set()) {
  const mine = new Set(me.friends ?? []);
  const byId = new Map(accounts.map(a => [a.id, a]));
  const friends = [...mine]
    .map(id => byId.get(id))
    .filter(Boolean)
    .map(other => {
      const mutual = (other.friends ?? []).includes(me.id);
      const room = mutual ? roomOf(other.id, rooms) : null;
      const invited = !!room && invitedBy.has(other.id)
        && !rooms.find(r => r.code === room.code).players.some(p => p.accountId === me.id);
      return { ...card(other), mutual, room, invited };
    })
    .sort((a, b) => Number(!!b.room) - Number(!!a.room) || Number(b.mutual) - Number(a.mutual)
      || a.pseudo.localeCompare(b.pseudo, 'fr'));
  const requests = accounts
    .filter(a => a.id !== me.id && !mine.has(a.id) && (a.friends ?? []).includes(me.id))
    .map(card)
    .sort((a, b) => a.pseudo.localeCompare(b.pseudo, 'fr'));
  return { friends, requests };
}

/** La liste de `me` avec `target` en plus, ou `{ error }` */
export function withFriend(me, target) {
  if (!target) return { error: 'Aucun joueur ne porte ce pseudo.' };
  if (target.id === me.id) return { error: 'C’est ton propre pseudo.' };
  const friends = me.friends ?? [];
  if (friends.includes(target.id)) return { friends };
  if (friends.length >= FRIENDS_MAX) return { error: `${FRIENDS_MAX} amis au plus.` };
  return { friends: [...friends, target.id] };
}
