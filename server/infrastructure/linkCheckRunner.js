/**
 * Infrastructure - La vérification des liens de toute la banque (A-08).
 *
 * Une vidéo à la fois, 300 ms entre deux, une seule vérification par vidéo (plusieurs
 * plages d'une même vidéo partagent son résultat). Une seule vérification tourne à la
 * fois : la tâche périodique et `POST /api/links/check` passent par `runLinkChecks`.
 */
import { loadQuestions } from './questionRepository.js';
import { applyCheckResults } from './linkCheckRepository.js';
import { checkYouTubeLink, extractYouTubeId } from '../domain/linkCheck.js';
import { dedupeQuestions } from '../domain/questionDraw.js';
import { questionKey } from '../domain/bank.js';

export const LINK_CHECK_DELAY_MS = 300;
export const LINK_CHECK_FIRST_RUN_MS = 10 * 60 * 1000;
const DEFAULT_INTERVAL_HOURS = 24;

export class LinkCheckBusyError extends Error {
  constructor() {
    super('Une vérification est déjà en cours.');
    this.name = 'LinkCheckBusyError';
  }
}

let running = null;

export function isLinkCheckRunning() {
  return running !== null;
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

/** La vidéo de chaque extrait de la banque : clé → identifiant YouTube */
async function videosByKey() {
  const data = await loadQuestions();
  const all = dedupeQuestions(Object.values(data).flatMap(list => (Array.isArray(list) ? list : [])));
  return new Map(all.map(question => [questionKey(question), extractYouTubeId(question.mediaUrl)]).filter(([key, id]) => key && id));
}

async function checkAll({ fetchImpl, delayMs, sleep }) {
  const videos = await videosByKey();
  const keysByVideo = new Map();
  for (const [key, videoId] of videos) {
    if (!keysByVideo.has(videoId)) keysByVideo.set(videoId, []);
    keysByVideo.get(videoId).push(key);
  }

  const results = {};
  let checked = 0;
  let dead = 0;
  let unplayable = 0;
  let first = true;
  for (const [videoId, keys] of keysByVideo) {
    if (!first) await sleep(delayMs);
    first = false;
    const status = await checkYouTubeLink(videoId, fetchImpl);
    checked += 1;
    if (status === 'unknown') continue;
    for (const key of keys) results[key] = status;
    if (status === 'dead') dead += keys.length;
    if (status === 'unplayable') unplayable += keys.length;
  }
  // Le passage dure plusieurs minutes : un lien corrigé entre-temps n'a pas été vérifié
  const current = await videosByKey();
  for (const key of Object.keys(results)) if (current.get(key) !== videos.get(key)) delete results[key];
  if (Object.keys(results).length > 0) await applyCheckResults(results);
  // checked : vidéos interrogées ; dead : extraits marqués morts ; unplayable : signalés
  return { checked, dead, unplayable };
}

/**
 * Vérifie toute la banque et rend `{ checked, dead }`. LinkCheckBusyError si une
 * vérification tourne déjà.
 */
export function runLinkChecks({ fetchImpl = globalThis.fetch, delayMs = LINK_CHECK_DELAY_MS, sleep = wait } = {}) {
  if (running) return Promise.reject(new LinkCheckBusyError());
  running = checkAll({ fetchImpl, delayMs, sleep }).finally(() => {
    running = null;
  });
  return running;
}

/** Période en heures : `LINK_CHECK_INTERVAL_HOURS` (24 par défaut, 0 = coupée). */
export function linkCheckIntervalHours(env = process.env) {
  const raw = env.LINK_CHECK_INTERVAL_HOURS;
  if (raw === undefined || raw === '') return DEFAULT_INTERVAL_HOURS;
  const hours = Number(raw);
  return Number.isFinite(hours) && hours >= 0 ? hours : DEFAULT_INTERVAL_HOURS;
}

/**
 * Lance la tâche périodique (appelée par index.js) : premier passage 10 min après le
 * démarrage, puis toutes les `LINK_CHECK_INTERVAL_HOURS` heures. Coupée si la période
 * vaut 0 ou si `NODE_ENV=test`. Rend une fonction qui l'arrête.
 */
export function startLinkChecks({
  env = process.env,
  fetchImpl = globalThis.fetch,
  firstRunMs = LINK_CHECK_FIRST_RUN_MS,
  log = console
} = {}) {
  const hours = linkCheckIntervalHours(env);
  if (env.NODE_ENV === 'test' || hours === 0) return () => {};

  const run = () => {
    if (isLinkCheckRunning()) return;
    runLinkChecks({ fetchImpl })
      .then(({ checked, dead, unplayable }) =>
        log.log(`🔗 Liens vérifiés : ${checked} vidéo(s), ${dead} extrait(s) mort(s), ${unplayable} illisible(s)`))
      .catch(error => log.error('Contrôle des liens : échec', error?.message || error));
  };
  let interval = null;
  const first = setTimeout(() => {
    run();
    // setInterval plafonne à ~24,8 jours
    interval = setInterval(run, Math.min(hours * 60 * 60 * 1000, 2 ** 31 - 1));
    interval.unref?.();
  }, firstRunMs);
  first.unref?.();
  return () => {
    clearTimeout(first);
    if (interval) clearInterval(interval);
  };
}
