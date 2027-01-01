/**
 * Domaine métier pur - La bibliothèque : les sons du jeu, à écouter hors d'une partie. Publique,
 * réponses et vidéos comprises (choix du 2026-12-31) ; ni les indices, ni les réponses acceptées,
 * ni les identifiants d'extraits n'en sortent. Ne mute rien. La page les range elle-même
 * (`src/lib/bank/rows.ts`).
 */
import { categoriesOf, playableQuestions } from './bank.js';
import { extractYouTubeId } from './linkCheck.js';
import { cleanFields } from './questionFields.js';

const SHOWN_FIELDS = ['song', 'artist', 'type', 'number', 'year'];

/** Un son : son titre, ses thèmes, et ce qu'on joue (vidéo, plage, volume) */
function soundOf(question) {
  const { startTime, endTime, duration, loudness, volume, tags } = question;
  const fields = cleanFields(question.fields);
  return {
    video: extractYouTubeId(question.mediaUrl),
    start: startTime ?? 0,
    ...(endTime ? { end: endTime } : {}),
    ...(duration ? { duration } : {}),
    title: question.answer.trim(),
    categories: categoriesOf(question),
    ...(Array.isArray(tags) && tags.length > 0 ? { tags } : {}),
    ...Object.fromEntries(SHOWN_FIELDS.filter(key => fields[key]).map(key => [key, fields[key]])),
    ...(loudness !== undefined ? { loudness } : {}),
    ...(volume !== undefined ? { volume } : {}),
  };
}

/** Tous les sons jouables de la banque, liens morts exclus */
export function libraryOf(questionsData, deadKeys) {
  return playableQuestions(questionsData, deadKeys)
    .filter(question => extractYouTubeId(question.mediaUrl) && typeof question.answer === 'string')
    .map(soundOf);
}
