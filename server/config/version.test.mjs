import { test } from 'node:test'
import assert from 'node:assert'
import { readBuild, readCommit } from './version.js'
import { storageKind, storeFromEnv } from '../infrastructure/storage.js'

test('le commit servi : celui du Dockerfile, sinon celui de Render', () => {
  const render = '1024258f84a5d7462e39b1aa3b108568929ebc3f'
  assert.strictEqual(readCommit({ IOZYTEST_COMMIT: 'abc1234', RENDER_GIT_COMMIT: render }), 'abc1234')
  assert.strictEqual(readCommit({ IOZYTEST_COMMIT: '', RENDER_GIT_COMMIT: render }), '1024258f84a5')
})

test('le rang du commit : la dernière page de GitHub, null s\'il ne répond pas', async () => {
  const env = { RENDER_GIT_COMMIT: '456c9cbbf664' }
  const link = '<https://api.github.com/x?per_page=1&sha=4&page=2>; rel="next", <https://api.github.com/x?per_page=1&sha=4&page=302>; rel="last"'
  const answer = (status, headers) => async () => new Response('[]', { status, headers })
  assert.strictEqual(await readBuild(env, answer(200, { link })), 302)
  assert.strictEqual(await readBuild(env, answer(403, {})), null)
  assert.strictEqual(await readBuild(env, async () => { throw new Error('hors ligne') }), null)
})

test('le rang du commit : la liste livrée dans l\'image d\'abord, sans demander à GitHub', async () => {
  const list = 'ccc333\nbbb222\naaa111\n'
  const never = async () => { throw new Error('appel inutile') }
  assert.strictEqual(await readBuild({ RENDER_GIT_COMMIT: 'ccc333' }, never, list), 3)
  assert.strictEqual(await readBuild({ RENDER_GIT_COMMIT: 'aaa1' }, never, list), 1)
  const link = '<https://api.github.com/x?page=302>; rel="last"'
  const github = async () => new Response('[]', { headers: { link } })
  assert.strictEqual(await readBuild({ RENDER_GIT_COMMIT: 'ddd444' }, github, list), 302)
})

test('/api/health dit où vivent les données : redis seulement si les deux variables y sont', () => {
  const url = 'https://exemple.upstash.io'
  assert.strictEqual(storageKind(storeFromEnv({})), 'disk')
  assert.strictEqual(storageKind(storeFromEnv({ UPSTASH_REDIS_REST_URL: url })), 'disk')
  assert.strictEqual(storageKind(storeFromEnv({ UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: 'jeton' })), 'redis')
})
