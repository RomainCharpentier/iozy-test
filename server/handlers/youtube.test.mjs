/** Durée, volume et année d'une vidéo : la page publique, sinon l'API officielle. Aucun réseau. */
import { afterEach, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert';
import { getVideoDuration } from './youtubeHandlers.js';

const realFetch = globalThis.fetch;
const realKey = process.env.YOUTUBE_API_KEY;
let calls;

beforeEach(() => { calls = []; delete process.env.YOUTUBE_API_KEY; });
afterEach(() => {
  globalThis.fetch = realFetch;
  if (realKey === undefined) delete process.env.YOUTUBE_API_KEY;
  else process.env.YOUTUBE_API_KEY = realKey;
});

const PAGE = '"lengthSeconds":"228","loudnessDb":5.7,"publishDate":"2017-01-12T21:00:02-08:00"';
const API = { items: [{ snippet: { publishedAt: '2017-01-13T05:00:02Z' }, contentDetails: { duration: 'PT3M48S' } }] };
const refused = { ok: false, status: 429 };

/** `page` et `api` : ce que répondent youtube.com et googleapis.com */
async function read({ page = refused, api = refused } = {}) {
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), headers: options.headers });
    return String(url).includes('googleapis') ? api : page;
  };
  const res = { code: 200, status(code) { this.code = code; return this; }, json(body) { this.body = body; } };
  await getVideoDuration({ params: { videoId: 'kJQP7kiw5Fk' } }, res);
  return { code: res.code, body: res.body };
}

describe('GET /api/youtube/duration/:videoId', () => {
  test('la page suffit quand YouTube la donne', async () => {
    process.env.YOUTUBE_API_KEY = 'cle';
    const { body } = await read({ page: { ok: true, text: async () => PAGE } });
    assert.deepStrictEqual(body, { videoId: 'kJQP7kiw5Fk', duration: 228, loudness: 5.7, year: 2017 });
    assert.strictEqual(calls.length, 1);
  });

  test('page refusée : l’API donne la durée et l’année, la clé hors de l’adresse', async () => {
    process.env.YOUTUBE_API_KEY = 'cle';
    const { body } = await read({ api: { ok: true, json: async () => API } });
    assert.deepStrictEqual(body, { videoId: 'kJQP7kiw5Fk', duration: 228, year: 2017 });
    assert.strictEqual(calls[1].headers['X-Goog-Api-Key'], 'cle');
    assert.ok(!calls[1].url.includes('cle'));
  });

  test('sans clé, clé refusée ou vidéo inconnue : une erreur, jamais une fausse valeur', async () => {
    assert.strictEqual((await read()).code, 502);
    assert.strictEqual(calls.length, 1);
    process.env.YOUTUBE_API_KEY = 'cle';
    assert.strictEqual((await read()).code, 502);
    assert.strictEqual((await read({ api: { ok: true, json: async () => ({ items: [] }) } })).code, 404);
  });

  test('clé refusée : le journal dit pourquoi, jamais la clé', async t => {
    process.env.YOUTUBE_API_KEY = 'cle-secrete';
    const warn = t.mock.method(console, 'warn', () => {});
    const error = { errors: [{ reason: 'forbidden' }], details: [{ '@type': 'x' }, { reason: 'SERVICE_DISABLED' }] };
    await read({ api: { ok: false, status: 403, json: async () => ({ error }) } });
    const line = warn.mock.calls.at(-1).arguments.join(' ');
    assert.match(line, /403 \(SERVICE_DISABLED\)/);
    assert.ok(!line.includes('cle-secrete'));
  });
});
