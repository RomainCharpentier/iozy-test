/**
 * Infrastructure - « À vérifier » : les écritures acceptées par un hôte en soirée (A-02).
 *
 * Un hôte n'est pas forcément éditeur de la banque (n'importe qui ouvre un salon) : une
 * contestation acceptée n'écrit donc jamais dans `questions.json`. Elle arrive ici, et
 * l'éditeur l'ajoute (ou non) aux réponses acceptées de l'extrait.
 * Rien de personnel n'est gardé : l'extrait, sa réponse, le texte proposé, la date.
 * Fichier : `CONTESTS_FILE` (tests), sinon `data/contests.json`.
 */

import fs from 'fs/promises';
import path from 'path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'url';
import { normalizeAnswer } from '../domain/answerUtils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_CONTESTS_FILE = path.join(__dirname, '../../data/contests.json');
/** Une file plus longue ne sera de toute façon pas relue : on garde les plus récentes */
export const REVIEW_MAX = 500;

export function getContestsFile() {
  return process.env.CONTESTS_FILE || DEFAULT_CONTESTS_FILE;
}

let writeChain = Promise.resolve();
function withWriteLock(task) {
  const run = writeChain.then(task, task);
  writeChain = run.catch(() => {});
  return run;
}

/** La file « À vérifier » ; vide si le fichier n'existe pas ou est illisible */
export async function loadContests() {
  try {
    const data = JSON.parse(await fs.readFile(getContestsFile(), 'utf-8'));
    return Array.isArray(data) ? data : [];
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('À vérifier : fichier illisible, ignoré', error.message);
    return [];
  }
}

async function writeContests(list) {
  const file = getContestsFile();
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmpFile = `${file}.${process.pid}.${Date.now()}.tmp`;
  try {
    await fs.writeFile(tmpFile, JSON.stringify(list, null, 2), 'utf-8');
    await fs.rename(tmpFile, file);
  } catch (error) {
    await fs.rm(tmpFile, { force: true }).catch(() => {});
    throw error;
  }
}

/** Ajoute une proposition (sans doublon : même extrait, même texte normalisé) */
export function addContest({ questionId, answer, text }) {
  return withWriteLock(async () => {
    const list = await loadContests();
    const key = normalizeAnswer(text);
    const existing = list.find(c => c.questionId === questionId && normalizeAnswer(c.text) === key);
    if (existing) return existing;
    const entry = { id: randomUUID(), questionId, answer, text, createdAt: new Date().toISOString() };
    await writeContests([...list, entry].slice(-REVIEW_MAX));
    return entry;
  });
}

/** Retire une proposition traitée ; false si elle n'existe plus */
export function deleteContest(id) {
  return withWriteLock(async () => {
    const list = await loadContests();
    const next = list.filter(c => c.id !== id);
    if (next.length === list.length) return false;
    await writeContests(next);
    return true;
  });
}
