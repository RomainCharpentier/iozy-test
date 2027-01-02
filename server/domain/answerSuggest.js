import { kindInGroup } from './answerDictionary.js';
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

// Même règle que KIND_PATTERNS de src/lib/questionFields.ts
const KIND_PATTERNS = [
  ['series', /dessins?[- ]anim/],
  ['film', /films?[- ]anim/],
  ['anime', /anim[eé]s?|manga/],
  ['song', /chanson|musique|music|song|single|tube/],
  ['game', /jeux?|game|vid[eé]oludique/],
  ['series', /s[eé]ries?|tv|t[eé]l[eé]/],
  ['film', /films?|cin[eé]ma|movie|disney/],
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
    const own = KIND_PATTERNS.find(([, pattern]) => pattern.test(text))?.[0];
    const kind = kindInGroup(typeof category === 'string' ? category : category?.id, own);
    if (kind) return kind;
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
  /\s(?:opening|ending|op|ed|intro|outro|g[ée]n[ée]rique|musique|soundtrack|theme\s+song|main\s+(?:title\s+)?theme)\b.*$/i;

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
  text = text.replace(/\s(?:ft|feat|featuring)\.?\s.*?(?=\s[-–—]\s|$)/i, ' ');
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

const MAX_WORK_QUERIES = 3;
// « Music from the Video Game » : ce n'est pas un titre
const GENERIC_WORK =
  /^(?:the\s+)?(?:original\s+)?(?:motion\s+picture|video\s*game|game|film|movie|series|tv|anime|main|end|opening|ending|soundtrack|official|officiel|le|la|les)(?:\s+(?:soundtrack|series|title))?$/i;
const WORK_MENTIONS = [
  // « (De "Encanto") », « (From "WandaVision: Episode 7") »
  /\b(?:from|de|du\s+film)\s+["“«]\s*([^"”»]+?)\s*["”»]/gi,
  // « 【TVアニメ「Œuvre」EDテーマ】 », « 『Œuvre』OP主題歌 »
  /(?:アニメ|劇場版|映画)\s*[「『]([^」』]+)[」』]/g,
  /[「『]([^」』]+)[」』]\s*(?:OP|ED|オープニング|エンディング|主題歌)/g,
  // « from the RIO 2 Soundtrack », « (From The Smurfs 2) »
  /\bfrom\s+(?:the\s+(?=[^()"|]+\s(?:soundtrack|movie)))?([^()"“|[\]]+?)\s*(?:soundtrack|[)）\]|]|$)/gi,
  // « (Fall Guys Theme) », « (NieR:Automata Original Soundtrack) »
  /\(([^()]+?)\s+(?:main\s+)?(?:theme|original\s+soundtrack|soundtrack|ost)\b/gi,
];

/**
 * Les noms d'œuvre à chercher pour une vidéo, du plus sûr au moins sûr : celui que le titre
 * cite (« De "Encanto" », « Fall Guys Theme »), le début du titre, puis ses autres morceaux
 * (« Jump Up, Super Star! - Super Mario Odyssey »).
 */
export function workQueries(title, kind) {
  const text = String(title || '');
  const cited = WORK_MENTIONS.flatMap((pattern) => [...text.matchAll(pattern)].map((m) => m[1].trim()));
  const parts = text
    .replace(/[[(【][^\])】]*[\])】]/g, ' ')
    .split(/\s*[|｜]\s*|\s[-–—~]\s/)
    .map((part) =>
      cleanVideoTitle(part.replace(/^\s*(?:la\s+|le\s+)?(?:g[ée]n[ée]rique|musique)\s+(?:de\s+(?:la\s+)?|du\s+|des\s+)/i, ''), kind)
    );
  const names = [
    // « Encanto: La fantastique famille Madrigal » : le nom court aussi
    ...cited.flatMap((name) => [name.split(/\s*:\s|\s[-–—]\s/)[0], name]),
    ...parts.slice(0, 1),
    cleanVideoTitle(text, kind),
    // Le dernier morceau nomme plus souvent l'œuvre que celui du milieu
    ...parts.slice(1).reverse(),
  ];
  const queries = names.map((name) => name.trim()).filter((name) => name.length > 1 && !GENERIC_WORK.test(name));
  return [...new Set(queries)].slice(0, MAX_WORK_QUERIES);
}

/** Vrai si le titre d'un morceau se lit dans la recherche : sinon le référentiel a répondu à côté. */
export function titleInQuery(title, query) {
  return compact(title) !== '' && compact(query).includes(compact(title));
}

// NFKD : « ８号 » (pleine chasse) vaut « 8号 »
export const compact = (value) => normalize(value).normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '');

/** Vrai si l'un des titres de l'œuvre contient la recherche, ou s'y lit. */
export function sameWork(titles, query) {
  const wanted = compact(query);
  return titles.map(compact).some((title) => title.length > 2 && (wanted.includes(title) || title.includes(wanted)));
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
      ...(suggestion.category ? { category: suggestion.category } : {}),
      ...(suggestion.style ? { style: suggestion.style } : {}),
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
  series: ['série télévisée', 'série tv', 'feuilleton', 'série de télévision', 'série web', 'sitcom', 'série d’animation', 'série animée', 'dessin animé'],
  game: ['jeu vidéo', 'jeu de'],
  song: ['chanson', 'single', 'morceau', 'titre'],
  other: [],
};

/** Vrai si la description Wikidata correspond au genre cherché. */
export function wikidataMatchesKind(description, kind) {
  const words = WIKIDATA_KIND_WORDS[kind] || [];
  if (words.length === 0) return true;
  // « série d'animation » s'écrit avec l'une ou l'autre apostrophe
  const plain = (value) => normalize(value).replace(/’/g, "'");
  return words.some((word) => plain(description).includes(plain(word)));
}
