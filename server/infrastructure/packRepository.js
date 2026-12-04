/**
 * Infrastructure - Les packs (N-01) : `[{ id, name, description, cover, questionIds,
 * createdAt, updatedAt }]`. Un pack ne garde que des identifiants d'extraits : le
 * supprimer ne touche aucun extrait.
 * Fichier : `PACKS_FILE` (tests), sinon `data/packs.json`.
 */
import path from 'path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'url';
import { createWriteLock, readJsonFile, writeJsonFile } from './jsonFile.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PACKS_FILE = path.join(__dirname, '../../data/packs.json');

export function getPacksFile() {
  return process.env.PACKS_FILE || DEFAULT_PACKS_FILE;
}

/** Le pack a été modifié ailleurs depuis que le client l'a lu ; `current` = la version enregistrée. */
export class PackConflictError extends Error {
  constructor(packId, current) {
    super(`Pack modifié ailleurs : ${packId}`);
    this.name = 'PackConflictError';
    this.current = current;
  }
}

export class PackNotFoundError extends Error {
  constructor(packId) {
    super(`Pack introuvable : ${packId}`);
    this.name = 'PackNotFoundError';
  }
}

const withWriteLock = createWriteLock();

function isPack(pack) {
  return pack !== null && typeof pack === 'object' && typeof pack.id === 'string'
    && typeof pack.name === 'string' && Array.isArray(pack.questionIds);
}

export async function loadPacks() {
  return readJsonFile(getPacksFile(), {
    empty: () => [],
    isValid: data => Array.isArray(data) && data.every(isPack),
    label: 'Fichier des packs illisible'
  });
}

export async function findPack(id) {
  return (await loadPacks()).find(pack => pack.id === id) ?? null;
}

/** Crée un pack à partir d'un contenu déjà validé (`validatePack`). */
export function createPack(value) {
  return withWriteLock(async () => {
    const packs = await loadPacks();
    const now = new Date().toISOString();
    const pack = { id: randomUUID(), ...value, createdAt: now, updatedAt: now };
    await writeJsonFile(getPacksFile(), [...packs, pack]);
    return pack;
  });
}

/**
 * Remplace le contenu d'un pack. `updatedAt` est la version que le client a lue :
 * si elle diffère, PackConflictError (rien n'est écrasé).
 */
export function updatePack(id, value, updatedAt) {
  return withWriteLock(async () => {
    const packs = await loadPacks();
    const index = packs.findIndex(pack => pack.id === id);
    if (index < 0) throw new PackNotFoundError(id);
    const current = packs[index];
    if (current.updatedAt !== updatedAt) throw new PackConflictError(id, current);
    const pack = { ...current, ...value, id, createdAt: current.createdAt, updatedAt: new Date().toISOString() };
    // Deux écritures dans la même milliseconde : la version doit quand même changer
    if (pack.updatedAt === current.updatedAt) pack.updatedAt = new Date(Date.parse(current.updatedAt) + 1).toISOString();
    const next = [...packs];
    next[index] = pack;
    await writeJsonFile(getPacksFile(), next);
    return pack;
  });
}

/** Supprime un pack (et rien d'autre) ; false s'il n'existe pas. */
export function deletePack(id) {
  return withWriteLock(async () => {
    const packs = await loadPacks();
    const next = packs.filter(pack => pack.id !== id);
    if (next.length === packs.length) return false;
    await writeJsonFile(getPacksFile(), next);
    return true;
  });
}
