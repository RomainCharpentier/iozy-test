import { ALIASES_MAX, ALIAS_MAX_LENGTH } from './questionAliases.js';
import { cleanFields } from './questionFields.js';

/**
 * Aide au nommage des réponses : logique pure (sans réseau).
 *
 * L'éditeur envoie le titre de la vidéo YouTube et les catégories de la question ;
 * on en tire une recherche propre, le genre à chercher (anime, film, série, jeu,
 * chanson) et, une fois les référentiels interrogés, des propositions
 * { answer, hint, source } dédoublonnées.
 */

const KIND_PATTERNS = [
  ['anime', /anim[eé]s?|manga/],
  ['song', /chanson|musique|music|song|single|tube/],
  ['game', /jeux?|game|vid[eé]oludique/],
  ['series', /s[eé]ries?|tv|t[eé]l[eé]/],
  ['film', /films?|cin[eé]ma|movie/],
];

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

/**
 * Le genre à chercher d'après les catégories de la question (identifiants ou
 * noms, catégories créées par l'utilisateur comprises). Plusieurs catégories :
 * la première reconnue l'emporte.
 */
export function categoryKind(categories = []) {
  for (const category of categories) {
    const text = normalize(typeof category === 'string' ? category : `${category?.id} ${category?.name}`);
    for (const [kind, pattern] of KIND_PATTERNS) {
      if (pattern.test(text)) return kind;
    }
  }
  return 'other';
}

// Mots d'habillage des titres YouTube, sans rapport avec l'œuvre.
const NOISE = [
  'official\\s+(?:music\\s+)?video', 'official\\s+audio', 'official\\s+trailer', 'official\\s+lyric\\s+video',
  'music\\s+video', 'lyric\\s+video', 'lyrics?', 'paroles', 'clip\\s+officiel', 'vid[ée]o\\s+officielle',
  'audio', 'visuali[sz]er', 'remaster(?:ed)?', '4k', 'hd', 'hq', '1080p', '720p', 'full\\s+version', 'version\\s+longue',
  'creditless', 'textless', 'nc(?:op|ed)', 'clean', 'trailer', 'teaser', 'bande[-\\s]annonce', 'vostfr', 'vf',
  // « Opening 1 », « Ending 3 Full », « Opening Theme », « Intro », « Générique de fin »
  '(?:opening|ending|op|ed|intro|outro)(?:\\s*\\d+)?(?:\\s+(?:full|tv\\s+size|theme(?:\\s+song)?))?',
  'g[ée]n[ée]rique(?:\\s+(?:de\\s+)?(?:d[ée]but|fin))?(?:\\s*\\d+)?',
  'theme\\s+song', 'main\\s+theme', 'title\\s+theme', 'ost', 'soundtrack', 'm/v', 'mv',
];
const NOISE_RE = new RegExp(`\\b(?:${NOISE.join('|')})\\b`, 'gi');
// Hors chansons : le nom de l'œuvre s'arrête au premier « Opening », « OP 1 », « Générique »…
const WORK_END_RE =
  /\s(?:opening|ending|op|ed|intro|outro|g[ée]n[ée]rique|theme\s+song|main\s+theme)\b.*$/i;

/**
 * Le titre de la vidéo, débarrassé de l'habillage : « Naruto Shippuden Opening 16 |
 * Silhouette by KANA-BOON » → « Naruto Shippuden » ; « Luis Fonsi - Despacito ft.
 * Daddy Yankee » → « Luis Fonsi - Despacito ».
 */
export function cleanVideoTitle(title, kind = 'other') {
  let text = String(title || '');
  // Chaînes japonaises officielles : « 「Œuvre」ノンクレジットOP映像｜Artiste「Chanson」 »,
  // « TVアニメ「Œuvre」2nd Season… », « 劇場版『Œuvre』… » : le nom de l'œuvre est
  // entre les premiers crochets, quand rien d'autre qu'un « TVアニメ » ne les précède
  const lead = kind !== 'song' && text.match(/^\s*([^「『]*)[「『]([^」』]+)[」』]/);
  if (lead && lead[2].trim() && !/[a-z0-9]/i.test(lead[1].replace(/ｔｖ|tv/gi, ''))) {
    return lead[2].trim();
  }
  // Contenu entre crochets ou parenthèses : presque toujours de l'habillage
  text = text.replace(/[[(【「『][^\])】」』]*[\])】」』]/g, ' ');
  // Invités d'une chanson : « ft. », « feat. »
  text = text.replace(/\s(?:ft|feat|featuring)\.?\s.*$/i, ' ');
  if (kind !== 'song') {
    // Hors chansons, ce qui suit « Opening 1 », « | » ou « - » parle du morceau ou de
    // la chaîne, pas de l'œuvre : on garde ce qui précède
    text = text.replace(WORK_END_RE, ' ');
    text = text.split(/\s[|｜]\s?|\s[-–—~]\s/)[0];
  } else {
    text = text.replace(/\s[|｜]\s?.*$/, ' ');
  }
  text = text.replace(NOISE_RE, ' ');
  text = text.replace(/[|｜"“”«»]/g, ' ');
  // Séparateur resté seul en fin de titre (« Breaking Bad - »)
  text = text.replace(/\s*[-–—:]+\s*$/, ' ');
  return text.replace(/\s{2,}/g, ' ').trim();
}

/** Première lettre en capitale (les descriptions Wikidata commencent en minuscule). */
export function capitalize(text) {
  const value = String(text || '').trim();
  return value ? value[0].toUpperCase() + value.slice(1) : value;
}

/**
 * Un indice ne doit pas donner la réponse : on retire l'indice qui la contient
 * (ou qui en est contenu), à l'accent et à la casse près.
 */
export function hintRevealsAnswer(hint, answer) {
  const h = normalize(hint).replace(/[^a-z0-9]+/g, ' ').trim();
  const a = normalize(answer).replace(/[^a-z0-9]+/g, ' ').trim();
  if (!h || !a) return false;
  return h.includes(a) || (a.length > 3 && a.includes(h));
}

/**
 * Propositions finales : réponses non vides, indice retiré s'il révèle la
 * réponse, doublons (même réponse) fusionnés en gardant la première.
 */
export function finalizeSuggestions(suggestions, limit = 5) {
  const seen = new Set();
  const out = [];
  for (const suggestion of suggestions) {
    const answer = String(suggestion?.answer || '').trim().slice(0, 200);
    if (!answer) continue;
    const key = normalize(answer).replace(/[^a-z0-9]+/g, '');
    if (!key || seen.has(key)) continue;
    seen.add(key);
    let hint = String(suggestion.hint || '').trim().slice(0, 200);
    if (hint && hintRevealsAnswer(hint, answer)) hint = '';
    const fields = cleanFields(suggestion.fields);
    const aliases = (suggestion.aliases ?? [])
      .map((alias) => String(alias).trim().slice(0, ALIAS_MAX_LENGTH))
      .filter((alias) => alias && alias.toLowerCase() !== answer.toLowerCase())
      .slice(0, ALIASES_MAX);
    out.push({
      answer,
      hint: hint || undefined,
      ...(Object.keys(fields).length > 0 ? { fields } : {}),
      ...(aliases.length > 0 ? { aliases } : {}),
      source: suggestion.source,
    });
    if (out.length >= limit) break;
  }
  return out;
}

/** Mots de la description Wikidata qui désignent chaque genre. */
export const WIKIDATA_KIND_WORDS = {
  anime: ['anime', 'animation', 'animé'],
  film: ['film'],
  series: ['série télévisée', 'série tv', 'feuilleton', 'série de télévision', 'série web', 'sitcom'],
  game: ['jeu vidéo', 'jeu de'],
  song: ['chanson', 'single', 'morceau', 'titre'],
  other: [],
};

/** Vrai si la description Wikidata correspond au genre cherché. */
export function wikidataMatchesKind(description, kind) {
  const words = WIKIDATA_KIND_WORDS[kind] || [];
  if (words.length === 0) return true;
  const text = normalize(description);
  return words.some((word) => text.includes(normalize(word)));
}
