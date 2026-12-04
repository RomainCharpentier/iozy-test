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

  test('l’URL interrogée est celle d’oEmbed', async () => {
    const { fetchImpl, calls } = answering(200);
    await checkYouTubeLink('dQw4w9WgXcQ', fetchImpl);
    assert.deepStrictEqual(calls, ['https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=dQw4w9WgXcQ&format=json']);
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
