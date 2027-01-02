/**
 * Aide au nommage des réponses dans l'éditeur.
 *
 * POST /api/suggest { title, categories, answer?, ai? } → { query, kind, suggestions, ai }
 *   title       le titre de la vidéo YouTube (ou ce que l'éditeur a de mieux)
 *   categories  les identifiants de catégorie de la question ; vide, l'IA propose le thème
 *   answer      la réponse déjà retenue : l'IA la garde et complète le reste
 *   ai          false pour se passer de l'IA (vrai par défaut si elle est réglée)
 * `suggestions` : [{ answer, hint?, fields?, aliases?, category?, style?, source }], l'IA d'abord (source « IA »), puis
 * les référentiels ; `ai` vaut 'used', 'off' (non réglée ou non demandée) ou
 * 'failed' (erreur de l'API : les référentiels restent).
 * Une œuvre déjà dans la banque garde son titre, ses autres titres et son indice (`asKnownWork`).
 * GET /api/suggest/status → { ai: boolean } (l'éditeur l'affiche).
 * POST /api/suggest/batch { items: [{ title, categories }] } (1 à 50) → { results },
 * une réponse de la forme ci-dessus par item, `{ suggestions: [] }` pour un item en échec.
 *
 * La route POST passe par writeGuard : elle peut coûter (appel à l'IA), elle est
 * réservée à qui peut modifier la banque.
 */

import { categoryKind, cleanVideoTitle, finalizeSuggestions, workQueries } from '../domain/answerSuggest.js';
import { asKnownWork, knownTitles } from '../domain/works.js';
import { searchReferences } from '../infrastructure/referenceSources.js';
import { createAiNamer, isAiNamingAvailable } from '../infrastructure/aiNamer.js';
import { loadCategories } from '../infrastructure/categoryRepository.js';
import { loadQuestions } from '../infrastructure/questionRepository.js';

const MAX_TITLE = 300;
const MAX_CATEGORIES = 10;
const MAX_EXAMPLES = 8;
const MAX_BATCH = 50;
const CACHE_TTL_MS = 60 * 60 * 1000;
const CACHE_MAX = 200;

function isCategoryList(value) {
  return Array.isArray(value)
    && value.length <= MAX_CATEGORIES
    && value.every((id) => typeof id === 'string' && id.length > 0 && id.length <= 100);
}

/** Quelques questions de la même catégorie, pour que l'IA suive le style de la banque. */
function pickExamples(questionsData, categoryIds) {
  const examples = [];
  for (const id of categoryIds) {
    for (const q of questionsData?.[id] || []) {
      if (q?.answer) examples.push({ answer: q.answer, hint: q.hint });
      if (examples.length >= MAX_EXAMPLES) return examples;
    }
  }
  return examples;
}

/** Les styles déjà donnés aux extraits de ces thèmes (« Rock »), ou de tous ; les époques viennent de l'année */
function stylesOf(questionsData, categoryIds) {
  const ids = categoryIds.length > 0 ? categoryIds : Object.keys(questionsData ?? {});
  const tags = ids.flatMap((id) => (questionsData?.[id] ?? []).flatMap((q) => q?.tags ?? []));
  return [...new Set(tags)].filter((tag) => !/^(Années|Avant) \d/.test(tag));
}

export function createSuggestHandlers({
  env = process.env,
  fetchImpl = globalThis.fetch,
  aiNamer = null,
  loadCategoriesImpl = loadCategories,
  loadQuestionsImpl = loadQuestions,
  log = console.error,
} = {}) {
  const aiAvailable = () => Boolean(aiNamer) || isAiNamingAvailable(env);
  let namer = aiNamer;
  // Les référentiels répondent la même chose d'une minute à l'autre : on garde
  // leurs réponses une heure (en mémoire, borné).
  const cache = new Map();
  // Un appel à l'IA se paie : la même demande (second clic, page rouverte) reprend sa réponse.
  // On garde la promesse : deux demandes en même temps n'en paient qu'une.
  const named = new Map();

  function nameOnce(input) {
    const key = JSON.stringify([input.title, input.answer, input.categoryNames]);
    const hit = named.get(key);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;
    namer ??= createAiNamer();
    const value = Promise.resolve(namer(input));
    named.delete(key);
    if (named.size >= CACHE_MAX) named.delete(named.keys().next().value);
    named.set(key, { at: Date.now(), value });
    // Une panne ou un refus ne se garde pas
    const forget = () => named.get(key)?.value === value && named.delete(key);
    value.then((result) => result || forget(), forget);
    return value;
  }

  async function references(query, kind) {
    const key = `${kind}|${query.toLowerCase()}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;
    const value = await searchReferences(query, kind, { fetchImpl });
    // Rien trouvé : peut-être une panne, qu'on ne garde pas une heure
    if (value.length === 0) return value;
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
    cache.set(key, { at: Date.now(), value });
    return value;
  }

  /** Les propositions pour un titre ; null si le titre ou les catégories sont invalides. */
  async function suggestOne({ title, categories = [], answer = '', ai = true } = {}) {
    if (
      typeof title !== 'string' || !title.trim() || title.length > MAX_TITLE || !isCategoryList(categories)
      || typeof answer !== 'string' || answer.length > MAX_TITLE
    ) {
      return null;
    }

    let categoryNames = categories;
    let all = [];
    try {
      all = await loadCategoriesImpl();
      categoryNames = categories.map((id) => all.find((c) => c.id === id)?.name || id);
    } catch {
      // Les noms servent à l'IA et à reconnaître le genre ; les identifiants suffisent
    }

    const kind = categoryKind([...categories, ...categoryNames]);
    // Hors chansons, le titre de la vidéo peut être celui du morceau : on essaie les noms d'œuvre
    // qu'il contient, jusqu'au premier que les référentiels connaissent
    const queries = kind === 'song' ? [cleanVideoTitle(title, kind) || title.trim()] : workQueries(title, kind);
    let query = queries[0] ?? '';
    let candidates = [];
    const lookUp = async () => {
      for (const next of queries.length > 0 ? queries : ['']) {
        query = next;
        candidates = await references(query, kind);
        if (candidates.length > 0) break;
      }
    };

    let bank = {};
    try {
      bank = await loadQuestionsImpl({ recent: true });
    } catch {
      // Banque illisible : on nomme quand même, sans elle
    }

    let aiStatus = 'off';
    const fromAi = [];
    const useAi = ai !== false && aiAvailable();
    // Sans thème, les référentiels cherchent au hasard : l'IA s'en passe, ils ne servent qu'à la relayer
    const aiAlone = useAi && categories.length === 0;
    if (!aiAlone) await lookUp();
    if (useAi) {
      try {
        const styles = stylesOf(bank, categories);
        const found = await nameOnce({
          title: title.trim(),
          answer: answer.trim(),
          categoryNames,
          themes: aiAlone ? all.map(({ id, name }) => ({ id, name })) : [],
          candidates,
          examples: pickExamples(bank, categories),
          works: knownTitles(bank, categories),
          styles,
        });
        if (found) {
          // Un thème inventé, ou donné alors qu'il est déjà choisi, ne compte pas
          const category = aiAlone && all.some((c) => c.id === found.category) ? found.category : undefined;
          const style = styles.includes(found.style) ? found.style : undefined;
          fromAi.push({ ...found, category, style, source: 'IA' });
        }
        aiStatus = 'used';
      } catch (error) {
        log('Aide au nommage : échec de l’IA :', error?.message || error);
        aiStatus = 'failed';
      }
    }
    if (aiAlone && fromAi.length === 0) await lookUp();

    const suggestions = [...fromAi, ...candidates].map((found) =>
      asKnownWork(bank, found, categories.length > 0 ? categories : [found.category].filter(Boolean), answer)
    );
    return { query, kind, suggestions: finalizeSuggestions(suggestions), ai: aiStatus };
  }

  async function suggest(req, res) {
    const result = await suggestOne(req.body || {});
    if (!result) return res.status(400).json({ error: 'Titre ou catégories invalides' });
    res.json(result);
  }

  /**
   * POST /api/suggest/batch { items: [{ title, categories }] } (1 à 50) → { results },
   * dans le même ordre, traités l'un après l'autre (A-10). Chaque résultat a la forme
   * d'une réponse de POST /api/suggest ; un item en échec rend `{ suggestions: [] }`.
   */
  async function suggestBatch(req, res) {
    const items = req.body?.items;
    if (!Array.isArray(items) || items.length < 1 || items.length > MAX_BATCH) {
      return res.status(400).json({ error: `items doit être une liste de 1 à ${MAX_BATCH} vidéos` });
    }
    const results = [];
    for (const item of items) {
      try {
        const result = item && typeof item === 'object' ? await suggestOne({ title: item.title, categories: item.categories ?? [] }) : null;
        results.push(result ?? { suggestions: [] });
      } catch (error) {
        log('Aide au nommage (lot) : échec d’un item :', error?.message || error);
        results.push({ suggestions: [] });
      }
    }
    res.json({ results });
  }

  function status(req, res) {
    res.json({ ai: aiAvailable() });
  }

  return { suggest, suggestBatch, status };
}
