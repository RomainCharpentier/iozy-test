/**
 * Domaine métier pur - La bibliothèque : les sons du jeu rangés par œuvre, à écouter hors d'une
 * partie. Publique, réponses et vidéos comprises (choix du 2026-12-31) ; ni les indices, ni les
 * réponses acceptées, ni les identifiants d'extraits n'en sortent. Ne mute rien.
 */
import { categoriesOf, playableQuestions } from './bank.js';
import { kindOfCategory } from './answerDictionary.js';
import { isSongWithArtist } from './artists.js';
import { normalizeAnswer } from './answerUtils.js';
import { extractYouTubeId } from './linkCheck.js';
import { artistNames, cleanFields } from './questionFields.js';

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

const singersOf = question => [...new Set(artistNames(cleanFields(question.fields).artist))];

const collator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });
/** Opening 1, Opening 2, ceux sans numéro… puis les endings, puis le reste */
const TYPES = ['Opening', 'Ending', 'OST'];
const typeRank = sound => (TYPES.indexOf(sound.type) + TYPES.length + 1) % (TYPES.length + 1);
const bySong = (a, b) => typeRank(a) - typeRank(b) || (!a.type && !a.song) - (!b.type && !b.song)
  || !!a.with - !!b.with   || !a.number - !b.number || collator.compare(a.number ?? '', b.number ?? '') || collator.compare(a.song ?? '', b.song ?? '');

// Un titre sans lettre latine se normalise à vide : il reste lui-même
const plain = text => normalizeAnswer(text) || text.trim();

/**
 * Les cartes où ranger une chanson : son artiste principal, et chaque invité qui a une autre
 * chanson dans la banque. Un duo n'a jamais sa propre carte ; ses autres noms vont dans `with`.
 */
function cardsOfSong(sound, title, names, songsOf) {
  return names
    .filter((name, i) => i === 0 || songsOf.get(plain(name)) > 1)
    .map(name => {
      const others = names.filter(other => other !== name);
      return { title: name, artist: true, sound: { ...sound, song: title, ...(others.length ? { with: others } : {}) } };
    });
}

/**
 * Les œuvres de la banque : même genre et même titre ; les chansons, par artiste.
 * Rangées en alternant les genres (chaque genre, ses œuvres les plus fournies d'abord) : la
 * première page montre de tout.
 */
export function libraryOf(questionsData, deadKeys) {
  const works = new Map();
  const questions = playableQuestions(questionsData, deadKeys)
    .filter(question => extractYouTubeId(question.mediaUrl) && typeof question.answer === 'string');
  const songsOf = new Map();
  for (const question of questions.filter(isSongWithArtist)) {
    for (const name of singersOf(question)) songsOf.set(plain(name), (songsOf.get(plain(name)) ?? 0) + 1);
  }
  for (const question of questions) {
    const categories = categoriesOf(question);
    const kind = kindOfCategory(categories[0]) ?? categories[0];
    const fields = cleanFields(question.fields);
    const title = question.answer.trim();
    const { artist: _artist, ...song } = soundOf(question, fields);
    const cards = kind === 'song' && isSongWithArtist(question)
      ? cardsOfSong(song, title, singersOf(question), songsOf)
      : [{ title, sound: soundOf(question, fields) }];
    for (const { sound, ...card } of cards) {
      const id = [card.artist ? 'artist' : kind, plain(card.title)].join('|');
      const work = works.get(id) ?? { id, kind, ...card, categories: [], sounds: [] };
      works.set(id, work);
      if (!work.artist && !work.year && fields.year) work.year = fields.year;
      for (const category of categories) if (!work.categories.includes(category)) work.categories.push(category);
      work.sounds.push(sound);
    }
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
