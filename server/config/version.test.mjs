import { test } from 'node:test'
import assert from 'node:assert'
import { readCommit } from './version.js'
import { storageKind, storeFromEnv } from '../infrastructure/storage.js'

test('le commit servi : celui du Dockerfile, sinon celui de Render', () => {
  const render = '1024258f84a5d7462e39b1aa3b108568929ebc3f'
  assert.strictEqual(readCommit({ IOZYTEST_COMMIT: 'abc1234', RENDER_GIT_COMMIT: render }), 'abc1234')
  assert.strictEqual(readCommit({ IOZYTEST_COMMIT: '', RENDER_GIT_COMMIT: render }), '1024258f84a5')
})

test('/api/health dit où vivent les données : redis seulement si les deux variables y sont', () => {
  const url = 'https://exemple.upstash.io'
  assert.strictEqual(storageKind(storeFromEnv({})), 'disk')
  assert.strictEqual(storageKind(storeFromEnv({ UPSTASH_REDIS_REST_URL: url })), 'disk')
  assert.strictEqual(storageKind(storeFromEnv({ UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: 'jeton' })), 'redis')
})
