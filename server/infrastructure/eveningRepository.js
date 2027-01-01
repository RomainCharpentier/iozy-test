/**
 * Infrastructure - Les soirées enregistrées (N-02) : `{ evenings: [Evening] }`.
 * Fichier : `EVENINGS_FILE` (tests), sinon `data/evenings.json` (gitignoré).
 * Mêmes garanties que les autres fichiers (`jsonFile.js`) : atomique, sérialisé,
 * illisible = erreur, jamais d'écrasement. Les soirées plus vieilles que
 * `EVENING_RETENTION_DAYS` (365) sont retirées à chaque écriture et ignorées à la lecture.
 */
import { createWriteLock, readJsonFile, writeJsonFile } from './jsonFile.js';
import { dataFilePath } from './dataFile.js';
import { applyGameToEvening, eraseFromEvening, isExpired, retentionDays } from '../domain/evening.js';

export function getEveningsFile() {
  return dataFilePath('EVENINGS_FILE', 'evenings.json');
}

export class EveningNotFoundError extends Error {
  constructor(id) {
    super(`Soirée introuvable : ${id}`);
    this.name = 'EveningNotFoundError';
  }
}

const withWriteLock = createWriteLock();

function isEvening(evening) {
  return evening !== null && typeof evening === 'object' && typeof evening.id === 'string'
    && Array.isArray(evening.participants) && Array.isArray(evening.games);
}

/** `recent` : pour afficher, jamais avant de modifier (storage.js) */
async function readAll({ recent = false } = {}) {
  const data = await readJsonFile(getEveningsFile(), {
    empty: () => ({ evenings: [] }),
    isValid: d => d !== null && typeof d === 'object' && Array.isArray(d.evenings) && d.evenings.every(isEvening),
    label: 'Fichier des soirées illisible',
    recent,
  });
  return data.evenings;
}

function fresh(evenings, now = Date.now()) {
  const days = retentionDays();
  return evenings.filter(evening => !isExpired(evening, now, days));
}

async function writeAll(evenings) {
  await writeJsonFile(getEveningsFile(), { evenings: fresh(evenings) });
}

/** Les soirées encore conservées */
export async function loadEvenings() {
  return fresh(await readAll({ recent: true }));
}

export async function findEvening(id) {
  return (await loadEvenings()).find(evening => evening.id === id) ?? null;
}

/**
 * Ajoute une partie terminée à la soirée `record.id` (créée si besoin).
 * `record` = `{ id, roomCode, startedAt, participants, game }` (voir domain/evening.js).
 */
export function addGameToEvening(record) {
  return withWriteLock(async () => {
    const evenings = await readAll();
    const index = evenings.findIndex(evening => evening.id === record.id);
    const evening = applyGameToEvening(index >= 0 ? evenings[index] : null, record);
    const next = [...evenings];
    if (index >= 0) next[index] = evening;
    else next.push(evening);
    await writeAll(next);
    return evening;
  });
}

/**
 * Modifie une soirée : `change(evening)` rend la nouvelle soirée (ou lève une erreur,
 * rien n'est écrit). EveningNotFoundError si elle n'existe pas ou plus.
 */
export async function updateEvening(id, change) {
  // D'abord sur la lecture récente : une soirée inventée ou un refus ne coûte pas une commande Redis
  const known = await findEvening(id);
  if (!known) throw new EveningNotFoundError(id);
  change(known);
  return withWriteLock(async () => {
    const evenings = await readAll();
    const index = evenings.findIndex(evening => evening.id === id);
    if (index < 0 || !fresh([evenings[index]]).length) throw new EveningNotFoundError(id);
    const evening = change(evenings[index]);
    const next = [...evenings];
    next[index] = evening;
    await writeAll(next);
    return evening;
  });
}

/** « Effacer mon nom » partout ; renvoie le nombre de soirées touchées */
export async function eraseIdentity(identity) {
  if (!(await loadEvenings()).some(evening => eraseFromEvening(evening, identity).changed)) return 0;
  return withWriteLock(async () => {
    const evenings = await readAll();
    let erased = 0;
    const next = evenings.map(evening => {
      const result = eraseFromEvening(evening, identity);
      if (result.changed) erased += 1;
      return result.evening;
    });
    if (erased > 0) await writeAll(next);
    return erased;
  });
}
