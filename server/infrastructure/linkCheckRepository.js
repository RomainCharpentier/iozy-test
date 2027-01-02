/**
 * Infrastructure - État des liens des extraits (A-08) :
 * `{ [clé]: { status: 'ok'|'dead'|'reported', checkedAt, reports?, flags?, faults? } }`,
 * `reports` : lecteurs en panne ; `flags` : drapeaux des éditeurs pendant ou après une partie ;
 * `faults` : ce qu'ils ont barré (`answer`, `sound` ou un champ) et la correction écrite, ou '' ;
 * clé = id de la question (ou son mediaUrl pour une ancienne). Rien de personnel :
 * le nombre de signalements, pas qui les a faits.
 * Fichier : `LINK_CHECKS_FILE` (tests), sinon `data/link-checks.json`.
 */
import path from 'path';
import { fileURLToPath } from 'url';
import { createWriteLock, readJsonFile, writeJsonFile } from './jsonFile.js';
import { deadKeysOf } from '../domain/linkCheck.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_LINK_CHECKS_FILE = path.join(__dirname, '../../data/link-checks.json');

export function getLinkChecksFile() {
  return process.env.LINK_CHECKS_FILE || DEFAULT_LINK_CHECKS_FILE;
}

const withWriteLock = createWriteLock();

function isChecks(data) {
  return data !== null && typeof data === 'object' && !Array.isArray(data);
}

export async function loadLinkChecks({ recent = false } = {}) {
  return readJsonFile(getLinkChecksFile(), {
    empty: () => ({}),
    isValid: isChecks,
    label: 'Fichier du contrôle des liens illisible',
    recent,
  });
}

/**
 * Enregistre les résultats d'une vérification : `{ [clé]: 'ok' | 'unplayable' | 'dead' }`.
 * 'dead' remplace tout ; 'unplayable' signale l'extrait comme un joueur (encore tiré) ;
 * 'ok' ne retire pas un signalement (l'éditeur tranche), il remet seulement en état
 * un extrait qui était mort.
 */
export function applyCheckResults(results, now = Date.now()) {
  return withWriteLock(async () => {
    const checks = await loadLinkChecks();
    const checkedAt = new Date(now).toISOString();
    for (const [key, status] of Object.entries(results)) {
      const current = checks[key];
      if (status === 'dead') {
        checks[key] = { ...current, status: 'dead', checkedAt };
      } else if (status === 'unplayable') {
        checks[key] = { ...current, status: 'reported', checkedAt };
      } else if (status === 'ok') {
        checks[key] = current?.status === 'reported'
          ? { ...current, checkedAt }
          : { ...current, status: 'ok', checkedAt };
      }
    }
    await writeJsonFile(getLinkChecksFile(), checks);
    return checks;
  });
}

/** Un joueur n'a pas pu lire l'extrait : 'reported' (+1), sans jamais rétrograder un 'dead'. */
export function recordMediaReport(key, now = Date.now()) {
  return withWriteLock(async () => {
    const checks = await loadLinkChecks();
    const current = checks[key];
    const reports = (current?.reports ?? 0) + 1;
    checks[key] = current?.status === 'dead'
      ? { ...current, reports }
      : { ...current, status: 'reported', checkedAt: new Date(now).toISOString(), reports };
    await writeJsonFile(getLinkChecksFile(), checks);
    return checks[key];
  });
}

/**
 * Un éditeur trouve l'extrait mauvais : +1 (`counted` faux : il l'a déjà signalé), l'état du lien ne
 * bouge pas. `fault` : ce qui est faux ; une correction déjà écrite ne s'efface pas par un vide.
 */
export function recordFlag(key, { counted = true, fault, value = '' } = {}) {
  return withWriteLock(async () => {
    const checks = await loadLinkChecks();
    const current = checks[key];
    checks[key] = { status: 'ok', ...current, flags: Math.max(1, (current?.flags ?? 0) + (counted ? 1 : 0)) };
    if (fault) checks[key].faults = { ...current?.faults, [fault]: value || current?.faults?.[fault] || '' };
    await writeJsonFile(getLinkChecksFile(), checks);
  });
}

/** L'extrait vient d'être corrigé : ses drapeaux tombent, l'état du lien reste. */
export function clearFlags(key) {
  return withWriteLock(async () => {
    const checks = await loadLinkChecks();
    if (!checks[key]?.flags) return;
    delete checks[key].flags;
    delete checks[key].faults;
    await writeJsonFile(getLinkChecksFile(), checks);
  });
}

/** Retire une entrée (l'éditeur a réparé ou gardé l'extrait) ; false si absente. */
export function deleteLinkCheck(key) {
  return withWriteLock(async () => {
    const checks = await loadLinkChecks();
    if (!Object.hasOwn(checks, key)) return false;
    delete checks[key];
    await writeJsonFile(getLinkChecksFile(), checks);
    return true;
  });
}

/** Les clés mortes ; un fichier illisible ne bloque jamais le jeu (aucune exclusion). */
export async function loadDeadKeys() {
  try {
    return deadKeysOf(await loadLinkChecks({ recent: true }));
  } catch (error) {
    console.error('Contrôle des liens : fichier illisible, aucun extrait exclu', error.message);
    return new Set();
  }
}
