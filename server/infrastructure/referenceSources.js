/**
 * Référentiels publics interrogés pour nommer une réponse (sans clé d'API) :
 *  - AniList (animes) : titres officiels, année, studio ;
 *  - Wikidata (films, séries, jeux, animes, tout le reste) : libellé français et
 *    description courte (« série d'animation japonaise de 2013 ») ;
 *  - Deezer (chansons) : titre et artiste.
 * Chaque source renvoie des propositions { answer, hint, source } ; une source en
 * panne ou lente renvoie [] (jamais d'exception). `fetchImpl` est injectable (tests).
 */

import { capitalize, sameWork, titleInQuery, wikidataMatchesKind } from '../domain/answerSuggest.js';

const TIMEOUT_MS = 6000;
// Wikimedia demande un User-Agent qui nomme l'outil, idéalement avec un contact :
// `IOZYTEST_USER_AGENT` permet d'en donner un en production (rien de personnel par défaut).
// Sans accent : AniList refuse (403) un en-tête qui en porte.
const USER_AGENT =
  process.env.IOZYTEST_USER_AGENT || 'IozyTest/1.0 (jeu de blindtest ; aide au nommage)';
// Wikidata refuse les rafales (429) : ses appels passent un par un, espacés.
const WIKIDATA_SPACING_MS = 250;
// Trop d'appels (429) : on attend ce que la source demande, une fois, si c'est raisonnable
const MAX_RETRY_AFTER_S = 60;
let wikidataQueue = Promise.resolve();
const SUB_ITEM = /^(?:saison|season|épisode|episode|filmographie|liste)\b/i;

/** Une source en panne ne bloque rien, mais se voit dans le journal. */
function warn(source, error) {
  console.warn(`Aide au nommage : ${source} indisponible (${error?.message || error})`);
}

function throttleWikidata(task) {
  const run = wikidataQueue.then(task);
  wikidataQueue = run
    .catch(() => {})
    .then(() => new Promise((resolve) => setTimeout(resolve, WIKIDATA_SPACING_MS)));
  return run;
}

async function getJson(fetchImpl, url, init = {}) {
  const send = () =>
    fetchImpl(url, {
      ...init,
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', ...(init.headers || {}) },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  let response = await send();
  const wait = response.status === 429 ? Number(response.headers?.get('retry-after') ?? NaN) : NaN;
  if (wait <= MAX_RETRY_AFTER_S) {
    await new Promise((resolve) => setTimeout(resolve, wait * 1000));
    response = await send();
  }
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

const ANILIST_QUERY = `query ($search: String) {
  Page(perPage: 6) {
    media(search: $search, type: ANIME, sort: SEARCH_MATCH) {
      title { romaji english native }
      synonyms
      seasonYear
      format
      studios(isMain: true) { nodes { name } }
    }
  }
}`;

// Spéciaux, OAV, clips : rarement l'œuvre qu'un opening illustre. Ils passent
// après les séries et films, l'ordre d'AniList restant sinon le même.
const MINOR_FORMATS = new Set(['SPECIAL', 'OVA', 'MUSIC', 'TV_SHORT']);
const ANILIST_LIMIT = 3;

/** Les résultats AniList, séries et films d'abord, bornés à ANILIST_LIMIT. */
export function rankAniListMedia(media) {
  const major = media.filter((item) => !MINOR_FORMATS.has(item?.format));
  const minor = media.filter((item) => MINOR_FORMATS.has(item?.format));
  return [...major, ...minor].slice(0, ANILIST_LIMIT);
}

const ANIME_FORMATS = { MOVIE: "Film d'animation", TV: 'Anime', TV_SHORT: 'Anime', OVA: 'OAV', ONA: 'Anime', SPECIAL: 'Anime' };

/** Animes sur AniList ; `frenchTitle` donne le titre français (Wikidata) s'il existe. */
export async function searchAniList(query, { fetchImpl = globalThis.fetch, frenchTitle } = {}) {
  if (!query) return [];
  try {
    const data = await getJson(fetchImpl, 'https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: ANILIST_QUERY, variables: { search: query } }),
    });
    // AniList répond à peu près : « Shine » ramène « Shine Post », mais aussi des titres sans rapport
    const media = rankAniListMedia(
      (data?.data?.Page?.media || []).filter((item) =>
        sameWork([...Object.values(item.title || {}), ...(item.synonyms || [])], query)
      )
    );
    return await Promise.all(
      media.map(async (item, index) => {
        const english = item.title?.english;
        const romaji = item.title?.romaji;
        // Titre français pour le meilleur résultat seulement (un appel Wikidata de plus)
        const french =
          frenchTitle && index === 0 ? await frenchTitle(english || romaji).catch(() => null) : null;
        const studio = item.studios?.nodes?.[0]?.name;
        const hint = [ANIME_FORMATS[item.format] || 'Anime', item.seasonYear, studio].filter(Boolean).join(' · ');
        // Studio et année : champs de l'œuvre (affichés au résultat, pas à deviner)
        const fields = {};
        if (studio) fields.studio = studio;
        if (item.seasonYear) fields.year = String(item.seasonYear);
        return { answer: french || english || romaji, hint, fields, source: 'AniList' };
      })
    );
  } catch (error) {
    warn('AniList', error);
    return [];
  }
}

/**
 * Recherche Wikidata en français, filtrée sur le genre d'après la description
 * (« film », « jeu vidéo »…). L'indice est la description, en capitale.
 */
export async function searchWikidata(query, kind, { fetchImpl = globalThis.fetch, limit = 3 } = {}) {
  if (!query) return [];
  try {
    const url = new URL('https://www.wikidata.org/w/api.php');
    url.search = new URLSearchParams({
      action: 'wbsearchentities',
      search: query,
      language: 'fr',
      uselang: 'fr',
      type: 'item',
      limit: '10',
      format: 'json',
    }).toString();
    const data = await throttleWikidata(() => getJson(fetchImpl, url));
    return (data?.search || [])
      .filter(
        (item) =>
          item.label &&
          item.description &&
          wikidataMatchesKind(item.description, kind) &&
          // Une saison ou un épisode n'est pas une réponse de blindtest
          !SUB_ITEM.test(item.label) &&
          !SUB_ITEM.test(item.description)
      )
      .slice(0, limit)
      .map((item) => {
        // « film de 2021 »
        const year = item.description.match(/\b(?:19|20)\d{2}\b/)?.[0];
        return {
          answer: item.label,
          hint: capitalize(item.description),
          ...(year ? { fields: { year } } : {}),
          source: 'Wikidata',
        };
      });
  } catch (error) {
    warn('Wikidata', error);
    return [];
  }
}

/** Le titre français Wikidata d'un anime connu par son titre anglais ou romaji. */
export function wikidataFrenchAnimeTitle({ fetchImpl = globalThis.fetch } = {}) {
  return async (title) => {
    const [first] = await searchWikidata(title, 'anime', { fetchImpl, limit: 1 });
    return first?.answer || null;
  };
}

/** Chansons sur Deezer : réponse = titre, indice = artiste. */
export async function searchDeezer(query, { fetchImpl = globalThis.fetch } = {}) {
  if (!query) return [];
  try {
    const url = `https://api.deezer.com/search?limit=5&q=${encodeURIComponent(query)}`;
    const data = await getJson(fetchImpl, url);
    return (data?.data || [])
      .map((track) => ({
        answer: track.title_short || track.title,
        hint: track.artist?.name,
        fields: track.artist?.name ? { artist: track.artist.name } : {},
        source: 'Deezer',
      }))
      // Un morceau que Deezer ne connaît pas ramène d'autres titres du même artiste
      .filter((track) => titleInQuery(track.answer, query));
  } catch (error) {
    warn('Deezer', error);
    return [];
  }
}

/** Les référentiels du genre, dans l'ordre de confiance. */
export async function searchReferences(query, kind, { fetchImpl = globalThis.fetch } = {}) {
  switch (kind) {
    case 'anime': {
      const anilist = await searchAniList(query, {
        fetchImpl,
        frenchTitle: wikidataFrenchAnimeTitle({ fetchImpl }),
      });
      // Wikidata seul si AniList ne connaît pas le titre
      return anilist.length > 0 ? anilist : searchWikidata(query, 'anime', { fetchImpl });
    }
    case 'song': {
      const [deezer, wikidata] = await Promise.all([
        searchDeezer(query, { fetchImpl }),
        searchWikidata(query, 'song', { fetchImpl, limit: 2 }),
      ]);
      return [...deezer, ...wikidata];
    }
    default:
      return searchWikidata(query, kind, { fetchImpl });
  }
}
