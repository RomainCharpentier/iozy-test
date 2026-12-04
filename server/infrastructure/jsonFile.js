/**
 * Fichiers JSON de `data/` : mêmes garanties que `questionRepository` (corbeille, packs,
 * contrôle des liens).
 * - un fichier absent vaut la valeur vide ; un fichier illisible ou de mauvaise forme lève
 *   CorruptedDataFileError, et rien ne l'écrase ensuite ;
 * - l'écriture est atomique (fichier temporaire puis rename) ;
 * - les lectures-modifications-écritures d'un même fichier sont sérialisées (`createWriteLock`).
 */
import fs from 'fs/promises';
import path from 'path';

export class CorruptedDataFileError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'CorruptedDataFileError';
  }
}

/**
 * Lit un fichier JSON. `empty()` si absent ; CorruptedDataFileError si le JSON est
 * invalide ou si `isValid(data)` est faux.
 */
export async function readJsonFile(file, { empty, isValid, label }) {
  let raw;
  try {
    raw = await fs.readFile(file, 'utf-8');
  } catch (error) {
    if (error.code === 'ENOENT') return empty();
    throw error;
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch (error) {
    throw new CorruptedDataFileError(`${label} : JSON invalide. Aucune écriture ne sera effectuée.`, { cause: error });
  }
  if (!isValid(data)) {
    throw new CorruptedDataFileError(`${label} : contenu inattendu. Aucune écriture ne sera effectuée.`);
  }
  return data;
}

/** Écrit un fichier JSON de manière atomique (tmp + rename). */
export async function writeJsonFile(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmpFile = `${file}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`;
  try {
    await fs.writeFile(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
    await fs.rename(tmpFile, file);
  } catch (error) {
    await fs.rm(tmpFile, { force: true }).catch(() => {});
    throw error;
  }
}

/** Une file d'attente : chaque tâche attend la précédente, un échec ne bloque pas la suite. */
export function createWriteLock() {
  let queue = Promise.resolve();
  return function withWriteLock(task) {
    const run = queue.then(task, task);
    queue = run.catch(() => {});
    return run;
  };
}
