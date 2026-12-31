/**
 * Domaine métier pur - Les sons proposés par les joueurs : `{ id, accountId, mediaUrl, answer,
 * category, artist?, status, createdAt, handledAt? }`. Une proposition n'est pas dans la banque :
 * un éditeur l'y ajoute, ou la refuse.
 */
import { kindOfCategory } from './answerDictionary.js';
import { extractYouTubeId } from './linkCheck.js';
import { FIELD_VALUE_MAX, formatArtists } from './questionFields.js';

export const PENDING_MAX = 10;
export const HANDLED_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const ANSWER_MAX = 200;

const textOf = value => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '');

/** Ce qu'un joueur envoie, nettoyé : `{ proposal }`, ou `{ error, field }` */
export function readProposal(body, categoryIds) {
  const videoId = extractYouTubeId(textOf(body.mediaUrl));
  if (!videoId) return { error: 'Lien YouTube invalide.', field: 'mediaUrl' };
  const answer = textOf(body.answer);
  if (!answer || answer.length > ANSWER_MAX) return { error: 'Le titre est obligatoire.', field: 'answer' };
  if (!categoryIds.includes(body.category)) return { error: 'Choisis un thème.', field: 'category' };
  const artist = kindOfCategory(body.category) === 'song' ? formatArtists(textOf(body.artist)).slice(0, FIELD_VALUE_MAX) : null;
  if (artist === '') return { error: 'L’artiste est obligatoire.', field: 'artist' };
  return {
    proposal: {
      mediaUrl: `https://www.youtube.com/watch?v=${videoId}`,
      answer,
      category: body.category,
      ...(artist ? { artist } : {}),
    },
  };
}

/** Une proposition traitée s'efface après 30 jours ; en attente, elle reste */
export function isExpired({ status, handledAt }, now) {
  return status !== 'pending' && now - Date.parse(handledAt) > HANDLED_RETENTION_MS;
}

/** Ce qu'en voit le client : jamais l'identifiant du compte */
export function toPublicProposal({ accountId: _account, ...proposal }) {
  return proposal;
}
