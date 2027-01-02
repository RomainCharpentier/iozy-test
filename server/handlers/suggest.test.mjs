import { test, describe } from 'node:test';
import assert from 'node:assert';
import { createSuggestHandlers } from './suggestHandlers.js';
import { createAiNamer, isAiNamingAvailable } from '../infrastructure/aiNamer.js';

// Faux référentiels : on répond selon l'hôte appelé, sans réseau.
function fakeFetch(calls = []) {
  return async (url, init = {}) => {
    const href = String(url);
    calls.push(href);
    const json = (body) => ({ ok: true, status: 200, json: async () => body });
    if (href.startsWith('https://graphql.anilist.co')) {
      const { variables } = JSON.parse(init.body);
      assert.strictEqual(variables.search, 'Shingeki no Kyojin');
      return json({
        data: {
          Page: {
            media: [
              {
                title: { romaji: 'Shingeki no Kyojin', english: 'Attack on Titan' },
                seasonYear: 2013,
                format: 'TV',
              },
            ],
          },
        },
      });
    }
    if (href.startsWith('https://www.wikidata.org')) {
      return json({
        search: [
          { label: "L'Attaque des Titans", description: 'série d’animation japonaise de 2013' },
          { label: 'Autre chose', description: 'jeu vidéo de 2016' },
        ],
      });
    }
    if (href.startsWith('https://api.deezer.com')) {
      return json({ data: [{ title: 'Despacito', artist: { name: 'Luis Fonsi' } }] });
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
}

function call(handler, body) {
  return new Promise((resolve) => {
    const res = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        resolve({ status: this.statusCode, body: payload });
      },
    };
    handler({ body }, res);
  });
}

const categories = async () => [
  { id: 'animes', name: 'Animes' },
  { id: 'chansons', name: 'Chansons' },
];
const questions = async () => ({
  animes: [{ answer: 'Naruto', hint: 'Ninja' }],
  chansons: [{ answer: 'Africa', tags: ['Années 80', 'Rock'] }, { answer: 'Halo', tags: ['Pop', 'Rock'] }],
});

describe('POST /api/suggest', () => {
  test('anime : AniList identifie l’œuvre, Wikidata donne le titre français', async () => {
    const { suggest } = createSuggestHandlers({
      env: {},
      fetchImpl: fakeFetch(),
      loadCategoriesImpl: categories,
      loadQuestionsImpl: questions,
    });
    const { status, body } = await call(suggest, {
      title: 'Shingeki no Kyojin Opening 1 Full',
      categories: ['animes'],
    });
    assert.strictEqual(status, 200);
    assert.strictEqual(body.kind, 'anime');
    assert.strictEqual(body.query, 'Shingeki no Kyojin');
    assert.strictEqual(body.ai, 'off');
    assert.deepStrictEqual(body.suggestions[0], {
      answer: "L'Attaque des Titans",
      hint: 'Anime · 2013',
      fields: { year: '2013' },
      source: 'AniList',
    });
  });

  test('chanson : Deezer donne le titre, l’artiste en indice', async () => {
    const { suggest } = createSuggestHandlers({
      env: {},
      fetchImpl: fakeFetch(),
      loadCategoriesImpl: categories,
      loadQuestionsImpl: questions,
    });
    const { body } = await call(suggest, {
      title: 'Luis Fonsi - Despacito ft. Daddy Yankee',
      categories: ['chansons'],
    });
    assert.strictEqual(body.kind, 'song');
    assert.deepStrictEqual(body.suggestions[0], {
      answer: 'Despacito',
      hint: 'Luis Fonsi',
      fields: { artist: 'Luis Fonsi' },
      source: 'Deezer',
    });
  });

  test('AniList refuse un User-Agent accentué : l’en-tête reste en ASCII', async () => {
    const agents = [];
    const inner = fakeFetch();
    const { suggest } = createSuggestHandlers({
      env: {},
      fetchImpl: (url, init) => {
        agents.push(init.headers['User-Agent']);
        return inner(url, init);
      },
      loadCategoriesImpl: categories,
    });
    await call(suggest, { title: 'Shingeki no Kyojin OP 1', categories: ['animes'] });
    assert.ok(agents.length > 0);
    for (const agent of agents) assert.match(agent, /^[\x20-\x7e]+$/);
  });

  test('une source qui demande d’attendre (429) est rappelée, et une panne n’est pas gardée', async () => {
    let status = 429;
    let count = 0;
    const { suggest } = createSuggestHandlers({
      env: {},
      fetchImpl: async () => {
        count += 1;
        if (status === 200) {
          return { ok: true, status, json: async () => ({ search: [{ label: 'Dune', description: 'film de 2021' }] }) };
        }
        return { ok: false, status, headers: new Headers({ 'retry-after': '0' }), json: async () => ({}) };
      },
      loadCategoriesImpl: categories,
    });
    const first = await call(suggest, { title: 'Dune', categories: ['films'] });
    assert.deepStrictEqual(first.body.suggestions, []);
    assert.strictEqual(count, 2);
    status = 200;
    const second = await call(suggest, { title: 'Dune', categories: ['films'] });
    assert.strictEqual(second.body.suggestions[0].answer, 'Dune');
    assert.deepStrictEqual(second.body.suggestions[0].fields, { year: '2021' });
  });

  test('le titre du morceau ne donne rien : l’œuvre citée plus loin est cherchée', async () => {
    const { suggest } = createSuggestHandlers({
      env: {},
      fetchImpl: async (url) => {
        const found = new URL(url).searchParams.get('search') === 'Super Mario Odyssey';
        const search = found ? [{ label: 'Super Mario Odyssey', description: 'jeu vidéo de 2017' }] : [];
        return { ok: true, status: 200, json: async () => ({ search }) };
      },
      loadCategoriesImpl: categories,
    });
    const { body } = await call(suggest, {
      title: 'Jump Up, Super Star! - Super Mario Odyssey (Nintendo Switch)',
      categories: ['jeux'],
    });
    assert.strictEqual(body.suggestions[0].answer, 'Super Mario Odyssey');
  });

  test('Deezer ne connaît pas le morceau : ses autres titres ne sont pas proposés', async () => {
    const { suggest } = createSuggestHandlers({
      env: {},
      fetchImpl: async (url) => ({
        ok: true,
        status: 200,
        json: async () =>
          String(url).includes('deezer') ? { data: [{ title: 'Maladie', artist: { name: 'Maxence' } }] } : { search: [] },
      }),
      loadCategoriesImpl: categories,
    });
    const { body } = await call(suggest, { title: 'MAXOULEZOZO - Cheveux', categories: ['chansons'] });
    assert.deepStrictEqual(body.suggestions, []);
  });

  test('l’IA passe en tête, reçoit les propositions et les exemples de la banque', async () => {
    let received;
    const { suggest } = createSuggestHandlers({
      env: {},
      fetchImpl: fakeFetch(),
      loadCategoriesImpl: categories,
      loadQuestionsImpl: questions,
      aiNamer: async (input) => {
        received = input;
        return {
          answer: "L'Attaque des Titans",
          hint: 'Studio WIT · 2013',
          aliases: ['SNK', ' ', "l'attaque des titans"],
          fields: { song: 'Guren no Yumiya', artist: '' },
        };
      },
    });
    const { body } = await call(suggest, { title: 'Shingeki no Kyojin OP 1', categories: ['animes'] });
    assert.strictEqual(body.ai, 'used');
    assert.deepStrictEqual(body.suggestions[0], {
      answer: "L'Attaque des Titans",
      hint: 'Studio WIT · 2013',
      fields: { song: 'Guren no Yumiya' },
      aliases: ['SNK'],
      source: 'IA',
    });
    // Le doublon venu d'AniList est fusionné
    assert.strictEqual(body.suggestions.filter((s) => s.answer === "L'Attaque des Titans").length, 1);
    assert.deepStrictEqual(received.categoryNames, ['Animes']);
    assert.deepStrictEqual(received.examples, [{ answer: 'Naruto', hint: 'Ninja' }]);
    assert.ok(received.candidates.length > 0);
  });

  test('une œuvre de la banque : l’IA reçoit son titre, la fiche ses titres acceptés et son indice', async () => {
    let received;
    const { suggest } = createSuggestHandlers({
      env: {},
      fetchImpl: fakeFetch(),
      loadCategoriesImpl: categories,
      loadQuestionsImpl: async () => ({
        animes: [{ id: '1', category: 'animes', answer: "L'Attaque des Titans", aliases: ['SNK'], hint: 'Murs et géants' }],
      }),
      aiNamer: async (input) => {
        received = input;
        return { answer: 'Attack on Titan', hint: '2013', aliases: ["L'Attaque des Titans", 'AoT'], fields: { song: 'Guren no Yumiya' } };
      },
    });
    const { body } = await call(suggest, { title: 'Shingeki no Kyojin OP 1', categories: ['animes'] });
    assert.deepStrictEqual(received.works, ["L'Attaque des Titans"]);
    assert.deepStrictEqual(body.suggestions[0], {
      answer: "L'Attaque des Titans",
      hint: 'Murs et géants',
      fields: { song: 'Guren no Yumiya' },
      aliases: ['SNK'],
      source: 'IA',
    });
  });

  test('l’IA choisit un style parmi ceux de la banque, époques exceptées', async () => {
    let received;
    let style = 'Rock';
    const { suggest } = createSuggestHandlers({
      env: {},
      fetchImpl: fakeFetch(),
      loadCategoriesImpl: categories,
      loadQuestionsImpl: questions,
      aiNamer: async (input) => {
        received = input;
        return { answer: 'Despacito', style };
      },
    });
    const first = await call(suggest, { title: 'Despacito', categories: ['chansons'] });
    assert.deepStrictEqual(received.styles, ['Rock', 'Pop']);
    assert.strictEqual(first.body.suggestions[0].style, 'Rock');
    style = 'Inventé';
    const second = await call(suggest, { title: 'Despacito 2', categories: ['chansons'] });
    assert.strictEqual(second.body.suggestions[0].style, undefined);
  });

  test('sans thème, l’IA en propose un, seule et une seule fois payée', async () => {
    const calls = [];
    let fetched = 0;
    let category = 'animes';
    const { suggest } = createSuggestHandlers({
      env: {},
      fetchImpl: async (...args) => {
        fetched += 1;
        return fakeFetch()(...args);
      },
      loadCategoriesImpl: categories,
      loadQuestionsImpl: questions,
      aiNamer: async (input) => {
        calls.push(input);
        return { answer: 'Naruto Shippuden', category };
      },
    });
    const body = { title: 'Blue Bird - Ikimono Gakari', categories: [] };
    const [first, second] = await Promise.all([call(suggest, body), call(suggest, body)]);
    assert.strictEqual(first.body.suggestions[0].category, 'animes');
    assert.deepStrictEqual(second.body.suggestions, first.body.suggestions);
    await call(suggest, body);
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(fetched, 0);
    assert.ok(calls[0].themes.some((t) => t.id === 'animes' && t.name === 'Animes'));

    // Un thème qui n'existe pas est écarté
    category = 'inconnu';
    const other = await call(suggest, { title: 'Autre vidéo', categories: [] });
    assert.strictEqual(other.body.suggestions[0].category, undefined);
  });

  test('une réponse vide de l’IA n’est pas gardée, et les référentiels prennent le relais', async () => {
    let calls = 0;
    const { suggest } = createSuggestHandlers({
      env: {},
      fetchImpl: fakeFetch(),
      loadCategoriesImpl: categories,
      loadQuestionsImpl: questions,
      aiNamer: async () => {
        calls += 1;
        return null;
      },
    });
    const { body } = await call(suggest, { title: 'Inception', categories: [] });
    assert.ok(body.suggestions.length > 0);
    await call(suggest, { title: 'Inception', categories: [] });
    assert.strictEqual(calls, 2);
  });

  test('une IA en panne laisse les référentiels', async () => {
    const { suggest } = createSuggestHandlers({
      env: {},
      fetchImpl: fakeFetch(),
      loadCategoriesImpl: categories,
      loadQuestionsImpl: questions,
      aiNamer: async () => {
        throw new Error('529 overloaded');
      },
      log: () => {},
    });
    const { body } = await call(suggest, { title: 'Despacito', categories: ['chansons'] });
    assert.strictEqual(body.ai, 'failed');
    assert.strictEqual(body.suggestions[0].source, 'Deezer');
  });

  test('ai: false se passe de l’IA', async () => {
    let called = false;
    const { suggest } = createSuggestHandlers({
      env: {},
      fetchImpl: fakeFetch(),
      loadCategoriesImpl: categories,
      loadQuestionsImpl: questions,
      aiNamer: async () => {
        called = true;
        return null;
      },
    });
    const { body } = await call(suggest, { title: 'Despacito', categories: ['chansons'], ai: false });
    assert.strictEqual(called, false);
    assert.strictEqual(body.ai, 'off');
  });

  test('référentiels injoignables : liste vide, pas d’erreur', async () => {
    const { suggest } = createSuggestHandlers({
      env: {},
      fetchImpl: async () => {
        throw new Error('réseau coupé');
      },
      loadCategoriesImpl: categories,
      loadQuestionsImpl: questions,
    });
    const warn = console.warn;
    console.warn = () => {};
    try {
      const { status, body } = await call(suggest, { title: 'Inception', categories: ['films'] });
      assert.strictEqual(status, 200);
      assert.deepStrictEqual(body.suggestions, []);
    } finally {
      console.warn = warn;
    }
  });

  test('refuse un titre vide, trop long ou des catégories mal formées', async () => {
    const { suggest } = createSuggestHandlers({ env: {}, fetchImpl: fakeFetch() });
    for (const body of [
      {},
      { title: '  ' },
      { title: 'x'.repeat(301) },
      { title: 'ok', categories: 'animes' },
      { title: 'ok', categories: [42] },
      { title: 'ok', categories: [], answer: 42 },
    ]) {
      const { status } = await call(suggest, body);
      assert.strictEqual(status, 400, JSON.stringify(body));
    }
  });
});

describe('IA : réglage et requête', () => {
  test('active seulement avec des identifiants, coupable par IOZYTEST_AI_SUGGEST=off', () => {
    assert.strictEqual(isAiNamingAvailable({}), false);
    assert.strictEqual(isAiNamingAvailable({ ANTHROPIC_API_KEY: 'k' }), true);
    assert.strictEqual(isAiNamingAvailable({ ANTHROPIC_API_KEY: 'k', IOZYTEST_AI_SUGGEST: 'off' }), false);
  });

  test('demande une sortie structurée à Claude, avec repli, et lit la réponse', async () => {
    let params;
    const client = {
      beta: {
        messages: {
          parse: async (p) => {
            params = p;
            return { stop_reason: 'end_turn', parsed_output: {
              answer: ' Naruto ', hint: 'Ninja', aliases: ['NRT'], song: 'Haruka Kanata', artist: '', year: 'vers 2003', number: '1', style: '', theme: 'animes-openings',
            } };
          },
        },
      },
    };
    const name = createAiNamer({ client });
    const out = await name({ title: 'Naruto OP 1', answer: 'Naruto', categoryNames: ['Animes'], candidates: [], examples: [], styles: ['Rock'] });
    assert.deepStrictEqual(out, {
      answer: 'Naruto',
      hint: 'Ninja',
      aliases: ['NRT'],
      // Une année qui n'en est pas une est écartée
      fields: { song: 'Haruka Kanata', artist: '', year: '', number: '1' },
      category: 'animes-openings',
    });
    assert.match(params.messages[0].content, /Styles possibles : Rock/);
    assert.match(params.messages[0].content, /Réponse déjà retenue : Naruto/);
    assert.strictEqual(params.model, 'claude-sonnet-5-6');
    assert.strictEqual(params.fallbacks, 'default');
    assert.deepStrictEqual(params.betas, ['server-side-fallback-2026-07-01']);
    assert.strictEqual(params.output_config.effort, 'low');
    assert.ok(params.output_config.format);
    assert.match(params.messages[0].content, /Titre de la vidéo : Naruto OP 1/);
  });

  test('un refus ou une réponse vide donne null', async () => {
    const refusing = createAiNamer({
      client: { beta: { messages: { parse: async () => ({ stop_reason: 'refusal' }) } } },
    });
    assert.strictEqual(
      await refusing({ title: 't', categoryNames: [], candidates: [], examples: [] }),
      null
    );
    const empty = createAiNamer({
      client: {
        beta: { messages: { parse: async () => ({ stop_reason: 'end_turn', parsed_output: { answer: '' } }) } },
      },
    });
    assert.strictEqual(await empty({ title: 't', categoryNames: [], candidates: [], examples: [] }), null);
  });
});

describe('rankAniListMedia', () => {
  test('les séries et films passent avant les spéciaux, l’ordre d’AniList restant sinon', async () => {
    const { rankAniListMedia } = await import('../infrastructure/referenceSources.js');
    const media = [
      { title: { english: 'Black Clover: Jump Festa 2016 Special' }, format: 'SPECIAL' },
      { title: { english: 'Black Clover' }, format: 'TV' },
      { title: { english: 'Black Clover: Sword of the Wizard King' }, format: 'MOVIE' },
      { title: { english: 'Black Clover Mahou Tei' }, format: 'ONA' },
    ];
    assert.deepStrictEqual(
      rankAniListMedia(media).map((m) => m.title.english),
      ['Black Clover', 'Black Clover: Sword of the Wizard King', 'Black Clover Mahou Tei']
    );
  });
});
