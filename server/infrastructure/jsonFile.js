/**
 * Fichiers JSON de `data/`, lus et écrits par `storage.js` (disque, ou Redis en production).
 * - un fichier absent vaut la valeur vide ; un fichier illisible ou de mauvaise forme lève
 *   CorruptedDataFileError, et rien ne l'écrase ensuite ;
 * - l'écriture est atomique (fichier temporaire puis rename) ;
 * - les lectures-modifications-écritures d'un même fichier sont sérialisées (`createWriteLock`).
 */
import { promisify } from 'node:util';
import { gzip, gunzip } from 'node:zlib';
import { store } from './storage.js';

/** Au-delà, le fichier est compressé : Redis (offre gratuite) refuse une valeur de plus de 10 Mo */
const GZIP_FROM = 256 * 1024;
const isGzip = bytes => bytes[0] === 0x1f && bytes[1] === 0x8b;

export class CorruptedDataFileError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'CorruptedDataFileError';
  }
}

/**
 * Lit un fichier JSON. `empty()` si absent ; CorruptedDataFileError si le JSON est
 * invalide ou si `isValid(data)` est faux. `recent` : lecture d'il y a une minute au plus
 * (storage.js), pour afficher ; jamais avant de modifier.
 */
export async function readJsonFile(file, { empty, isValid, label, recent = false }) {
  const raw = await (recent ? store.readRecent(file) : store.read(file));
  if (raw === null) return empty();
  let data;
  try {
    data = JSON.parse((isGzip(raw) ? await promisify(gunzip)(raw) : raw).toString('utf-8'));
  } catch (error) {
    throw new CorruptedDataFileError(`${label} : JSON invalide. Aucune écriture ne sera effectuée.`, { cause: error });
  }
  if (!isValid(data)) {
    throw new CorruptedDataFileError(`${label} : contenu inattendu. Aucune écriture ne sera effectuée.`);
  }
  return data;
}

/** Écrit un fichier JSON de manière atomique (storage.js : tmp + rename sur disque, SET dans Redis). */
export async function writeJsonFile(file, data) {
  const json = JSON.stringify(data);
  return store.write(file, json.length > GZIP_FROM ? await promisify(gzip)(json) : json);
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
