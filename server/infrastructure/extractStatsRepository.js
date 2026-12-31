/**
 * Infrastructure - Statistiques des extraits (D-02) :
 * `{ [questionKey]: { plays, players, found, foundMsTotal, foundTimed, lastPlayedAt } }`.
 * Fichier : `EXTRACT_STATS_FILE` (tests), sinon `data/extract-stats.json` (gitignoré).
 * Atomique, sérialisé, illisible = erreur (jamais d'écrasement).
 */
import { createWriteLock, readJsonFile, writeJsonFile } from './jsonFile.js';
import { dataFilePath } from './dataFile.js';
import { applyGameToStats } from '../domain/difficulty.js';

export function getExtractStatsFile() {
  return dataFilePath('EXTRACT_STATS_FILE', 'extract-stats.json');
}

const withWriteLock = createWriteLock();

export async function loadExtractStats({ recent = false } = {}) {
  return readJsonFile(getExtractStatsFile(), {
    empty: () => ({}),
    isValid: data => data !== null && typeof data === 'object' && !Array.isArray(data)
      && Object.values(data).every(stat => stat !== null && typeof stat === 'object'),
    label: 'Fichier des statistiques d’extraits illisible',
    recent,
  });
}

/** Ajoute les extraits d'une partie terminée (`[{ questionKey, players, found, foundMs }]`) */
export function recordExtractStats(extracts, playedAt = new Date().toISOString()) {
  if (!extracts.length) return Promise.resolve();
  return withWriteLock(async () => {
    const stats = await loadExtractStats();
    await writeJsonFile(getExtractStatsFile(), applyGameToStats(stats, extracts, playedAt));
  });
}
