/**
 * Infrastructure - Les sons proposés par les joueurs (`domain/proposals.js`), hors de la banque.
 * Fichier : `PROPOSALS_FILE` (tests), sinon `data/proposals.json`. Les propositions traitées
 * depuis plus de 30 jours partent à la lecture, et du fichier à l'écriture suivante.
 */
import path from 'path';
import { randomUUID } from 'crypto';
import { fileURLToPath } from 'url';
import { isExpired, PENDING_MAX } from '../domain/proposals.js';
import { createWriteLock, readJsonFile, writeJsonFile } from './jsonFile.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_FILE = path.join(__dirname, '../../data/proposals.json');
const getFile = () => process.env.PROPOSALS_FILE || DEFAULT_FILE;

const withWriteLock = createWriteLock();

/** `recent` : pour afficher, jamais avant de modifier (storage.js) */
export async function loadProposals(now = Date.now(), { recent = false } = {}) {
  const all = await readJsonFile(getFile(), {
    empty: () => [],
    isValid: data => Array.isArray(data) && data.every(p => typeof p?.id === 'string' && typeof p.mediaUrl === 'string'),
    label: 'Propositions illisibles',
    recent,
  });
  return all.filter(proposal => !isExpired(proposal, now));
}

/** Ajoute une proposition en attente ; `{ error: 'known' | 'full' }` si la vidéo attend déjà ou si le compte a son compte */
export function addProposal(accountId, proposal, now = Date.now()) {
  return withWriteLock(async () => {
    const all = await loadProposals(now);
    const pending = all.filter(p => p.status === 'pending');
    if (pending.some(p => p.mediaUrl === proposal.mediaUrl)) return { error: 'known' };
    if (pending.filter(p => p.accountId === accountId).length >= PENDING_MAX) return { error: 'full' };
    const saved = { id: randomUUID(), accountId, ...proposal, status: 'pending', createdAt: new Date(now).toISOString() };
    await writeJsonFile(getFile(), [...all, saved]);
    return { proposal: saved };
  });
}

/** L'auteur retire une proposition en attente ; faux si elle est déjà traitée ou n'est pas à lui */
export function withdrawProposal(accountId, id, now = Date.now()) {
  return withWriteLock(async () => {
    const all = await loadProposals(now);
    const next = all.filter(p => !(p.id === id && p.accountId === accountId && p.status === 'pending'));
    if (next.length === all.length) return false;
    await writeJsonFile(getFile(), next);
    return true;
  });
}

/**
 * Traite une proposition en attente, une seule fois : `apply(proposal)` (l'ajout à la banque) passe
 * sous le verrou, avant l'écriture ; s'il lève, elle reste en attente. null si déjà traitée.
 */
export function settleProposal(id, status, apply = null, now = Date.now()) {
  return withWriteLock(async () => {
    const all = await loadProposals(now);
    const proposal = all.find(p => p.id === id && p.status === 'pending');
    if (!proposal) return null;
    await apply?.(proposal);
    const settled = { ...proposal, status, handledAt: new Date(now).toISOString() };
    await writeJsonFile(getFile(), all.map(p => (p === proposal ? settled : p)));
    return settled;
  });
}
