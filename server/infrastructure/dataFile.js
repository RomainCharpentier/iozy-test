/**
 * Chemin d'un fichier de `data/` pour les dépôts de la phase 7 : la variable
 * d'environnement si elle est réglée, sinon `data/<nom>`. Sous `node --test`
 * (NODE_TEST_CONTEXT) sans variable, un dossier temporaire propre au processus,
 * supprimé à sa sortie : un test oublieux n'écrit jamais dans le vrai `data/`.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.join(__dirname, '../../data');
const TEST_DIR = path.join(os.tmpdir(), `iozytest-test-data-${process.pid}`);
let cleanupArmed = false;

export function dataFilePath(envName, fileName, env = process.env) {
  if (env[envName]) return env[envName];
  if (!env.NODE_TEST_CONTEXT) return path.join(DATA_DIR, fileName);
  if (!cleanupArmed) {
    cleanupArmed = true;
    process.once('exit', () => fs.rmSync(TEST_DIR, { recursive: true, force: true }));
  }
  return path.join(TEST_DIR, fileName);
}
