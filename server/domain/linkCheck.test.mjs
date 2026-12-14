import { test, describe } from 'node:test';
import assert from 'node:assert';
import { checkYouTubeLink, extractYouTubeId, deadKeysOf } from './linkCheck.js';

const answering = (status) => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(String(url));
    return { status };
  };
  return { fetchImpl, calls };
};

describe('Contrôle des liens - domaine', () => {
  test('oEmbed : 200 ok ; 401, 403, 404 morts ; le reste inconnu', async () => {
    assert.strictEqual(await checkYouTubeLink('dQw4w9WgXcQ', answering(200).fetchImpl), 'ok');
    for (const status of [401, 403, 404]) {
      assert.strictEqual(await checkYouTubeLink('dQw4w9WgXcQ', answering(status).fetchImpl), 'dead');
    }
    for (const status of [429, 500, 503]) {
      assert.strictEqual(await checkYouTubeLink('dQw4w9WgXcQ', answering(status).fetchImpl), 'unknown');
    }
    const failing = async () => { throw new Error('réseau'); };
    assert.strictEqual(await checkYouTubeLink('dQw4w9WgXcQ', failing), 'unknown');
  });

  test('délai dépassé → inconnu', async () => {
    const slow = (url, { signal }) => new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason));
    });
    assert.strictEqual(await checkYouTubeLink('dQw4w9WgXcQ', slow, { timeoutMs: 20 }), 'unknown');
  });

  test('oEmbed d’abord, puis la page de la vidéo', async () => {
    const { fetchImpl, calls } = answering(200);
    await checkYouTubeLink('dQw4w9WgXcQ', fetchImpl);
    assert.deepStrictEqual(calls, [
      'https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=dQw4w9WgXcQ&format=json',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
    ]);
  });

  test('oEmbed 200 mais page UNPLAYABLE → illisible ; page muette, 429 ou consentement → ok', async () => {
    const page = (status, body) => async (url) =>
      String(url).includes('oembed') ? { status: 200 } : { status, text: async () => body };
    const unplayable = '{"playabilityStatus":{"status":"UNPLAYABLE","reason":"Vidéo non disponible"}}';
    assert.strictEqual(await checkYouTubeLink('dQw4w9WgXcQ', page(200, unplayable)), 'unplayable');
    assert.strictEqual(await checkYouTubeLink('dQw4w9WgXcQ', page(200, '{"playabilityStatus":{"status":"ERROR"}}')), 'unplayable');
    assert.strictEqual(await checkYouTubeLink('dQw4w9WgXcQ', page(200, '{"playabilityStatus":{"status":"OK"}}')), 'ok');
    // depuis un serveur, « prouve que tu n'es pas un robot » : rien n'est conclu
    assert.strictEqual(await checkYouTubeLink('dQw4w9WgXcQ', page(200, '{"playabilityStatus":{"status":"LOGIN_REQUIRED"}}')), 'ok');
    assert.strictEqual(await checkYouTubeLink('dQw4w9WgXcQ', page(200, '<html>consent.youtube.com</html>')), 'ok');
    assert.strictEqual(await checkYouTubeLink('dQw4w9WgXcQ', page(429, unplayable)), 'ok');
  });

  test('identifiant de vidéo extrait des formes courantes', () => {
    assert.strictEqual(extractYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30'), 'dQw4w9WgXcQ');
    assert.strictEqual(extractYouTubeId('https://youtu.be/dQw4w9WgXcQ?t=5'), 'dQw4w9WgXcQ');
    assert.strictEqual(extractYouTubeId('https://www.youtube.com/embed/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
    assert.strictEqual(extractYouTubeId('https://www.youtube.com/watch?list=x&v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
    assert.strictEqual(extractYouTubeId('https://example.com/video'), null);
    assert.strictEqual(extractYouTubeId(undefined), null);
  });

  test('clés mortes', () => {
    assert.deepStrictEqual(
      [...deadKeysOf({ a: { status: 'dead' }, b: { status: 'reported' }, c: { status: 'ok' } })],
      ['a']
    );
  });
});
