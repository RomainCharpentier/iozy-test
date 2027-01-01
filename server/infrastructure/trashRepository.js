/**
 * Infrastructure - La corbeille des extraits (A-09.3).
 *
 * Un extrait supprimé de tous ses thèmes y reste 30 jours : `{ id, question, deletedAt }`,
 * `id` = l'id de la question (ou son mediaUrl pour une ancienne), `question` = la question
 * avec `category` = l'union de ses thèmes. Les entrées plus vieilles sont purgées à chaque
 * lecture (en mémoire) et à chaque écriture (dans le fichier).
 * Fichier : `TRASH_FILE` (tests), sinon `data/trash.json`.
 */
import path from 'path';
import { fileURLToPath } from 'url';
import { questionKey } from '../domain/bank.js';
import { createWriteLock, readJsonFile, writeJsonFile } from './jsonFile.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_TRASH_FILE = path.join(__dirname, '../../data/trash.json');

export const TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

export function getTrashFile() {
  return process.env.TRASH_FILE || DEFAULT_TRASH_FILE;
}

const withWriteLock = createWriteLock();

function isEntry(entry) {
  return entry !== null && typeof entry === 'object' && typeof entry.id === 'string'
    && entry.question !== null && typeof entry.question === 'object';
}

/** Les entrées de moins de 30 jours (une date illisible est gardée : rien ne se perd par erreur). */
export function purgeExpired(entries, now = Date.now()) {
  return entries.filter(entry => {
    const at = Date.parse(entry.deletedAt);
    return !Number.isFinite(at) || now - at <= TRASH_RETENTION_MS;
  });
}

async function readAll() {
  return readJsonFile(getTrashFile(), {
    empty: () => [],
    isValid: data => Array.isArray(data) && data.every(isEntry),
    label: 'Corbeille illisible'
  });
}

/** La corbeille, la plus récente en premier. */
export async function loadTrash(now = Date.now()) {
  const entries = purgeExpired(await readAll(), now);
  return [...entries].sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt)));
}

/** Une entrée, ou null. */
export async function findTrashEntry(id) {
  return (await loadTrash()).find(entry => entry.id === id) ?? null;
}

/** Met une question à la corbeille (remplace une entrée de même id). */
export async function addToTrash(id, question, now = Date.now()) {
  return (await addEntries([{ id, question }], now))[0];
}

/** Tout un thème à la corbeille, en une seule écriture. */
export function addManyToTrash(questions, now = Date.now()) {
  return addEntries(questions.map(question => ({ id: questionKey(question), question })), now);
}

function addEntries(list, now) {
  return withWriteLock(async () => {
    const ids = new Set(list.map(({ id }) => id));
    const kept = purgeExpired(await readAll(), now).filter(entry => !ids.has(entry.id));
    const added = list.map(entry => ({ ...entry, deletedAt: new Date(now).toISOString() }));
    await writeJsonFile(getTrashFile(), [...kept, ...added]);
    return added;
  });
}

/** Retire une entrée (restaurée ou supprimée définitivement) ; false si elle n'y est plus. */
export function removeFromTrash(id, now = Date.now()) {
  return withWriteLock(async () => {
    const all = await readAll();
    const entries = purgeExpired(all, now);
    const next = entries.filter(entry => entry.id !== id);
    if (next.length === entries.length) {
      // Rien à retirer ; on écrit quand même si la purge a retiré quelque chose
      if (entries.length !== all.length) await writeJsonFile(getTrashFile(), entries);
      return false;
    }
    await writeJsonFile(getTrashFile(), next);
    return true;
  });
}
