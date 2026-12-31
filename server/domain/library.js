/**
 * Domaine métier pur - La bibliothèque : les sons du jeu rangés par œuvre, à écouter hors d'une
 * partie. Publique, réponses et vidéos comprises (choix du 2026-12-31) ; ni les indices, ni les
 * réponses acceptées, ni les identifiants d'extraits n'en sortent. Ne mute rien.
 */
import { categoriesOf, playableQuestions } from './bank.js';
import { kindOfCategory } from './answerDictionary.js';
import { normalizeAnswer } from './answerUtils.js';
import { extractYouTubeId } from './linkCheck.js';
import { cleanFields } from './questionFields.js';

/** Ce qu'on joue d'un extrait : sa vidéo, sa plage, son morceau, son volume */
function soundOf(question, fields) {
  const { startTime, endTime, loudness, volume } = question;
  return {
    video: extractYouTubeId(question.mediaUrl),
    start: startTime ?? 0,
    ...(endTime ? { end: endTime } : {}),
    ...Object.fromEntries(['song', 'artist', 'type', 'number'].filter(key => fields[key]).map(key => [key, fields[key]])),
    ...(loudness !== undefined ? { loudness } : {}),
    ...(volume !== undefined ? { volume } : {}),
  };
}

const collator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });
/** Opening 1, Opening 2, ceux sans numéro… puis les endings, puis le reste */
const TYPES = ['Opening', 'Ending', 'OST'];
const typeRank = sound => (TYPES.indexOf(sound.type) + TYPES.length + 1) % (TYPES.length + 1);
const bySong = (a, b) => typeRank(a) - typeRank(b) || (!a.type && !a.song) - (!b.type && !b.song)
  || !a.number - !b.number || collator.compare(a.number ?? '', b.number ?? '') || collator.compare(a.song ?? '', b.song ?? '');

/**
 * Les œuvres de la banque : même genre et même titre ; une chanson, même titre et même artiste.
 * Rangées en alternant les genres (chaque genre, ses œuvres les plus fournies d'abord) : la
 * première page montre de tout.
 */
export function libraryOf(questionsData, deadKeys) {
  const works = new Map();
  for (const question of playableQuestions(questionsData, deadKeys)) {
    if (!extractYouTubeId(question.mediaUrl) || typeof question.answer !== 'string') continue;
    const categories = categoriesOf(question);
    const kind = kindOfCategory(categories[0]) ?? categories[0];
    const fields = cleanFields(question.fields);
    const artist = kind === 'song' ? fields.artist : undefined;
    // Un titre sans lettre latine se normalise à vide : il reste lui-même
    const plain = text => normalizeAnswer(text) || text.trim();
    const id = [kind, plain(question.answer), artist ? plain(artist) : ''].join('|');
    const work = works.get(id)
      ?? { id, kind, title: question.answer.trim(), ...(artist ? { artist } : {}), categories: [], sounds: [] };
    works.set(id, work);
    if (!work.year && fields.year) work.year = fields.year;
    for (const category of categories) if (!work.categories.includes(category)) work.categories.push(category);
    work.sounds.push(soundOf(question, fields));
  }
  const seen = new Map();
  return [...works.values()]
    .sort((a, b) => b.sounds.length - a.sounds.length || collator.compare(a.title, b.title))
    .map(({ kind, ...work }) => {
      const rank = seen.get(kind) ?? 0;
      seen.set(kind, rank + 1);
      return { rank, work: { ...work, sounds: work.sounds.sort(bySong) } };
    })
    .sort((a, b) => a.rank - b.rank)
    .map(entry => entry.work);
}
