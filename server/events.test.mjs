import { test } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

// Le nom d'un événement Socket.IO se répète des deux côtés : un nom émis que personne
// n'écoute en face est une faute de frappe ou un reste. Lu dans le code, sans rien lancer.
const root = fileURLToPath(new URL('..', import.meta.url))

function eventNames(dir, method) {
  const names = new Set()
  for (const file of fs.readdirSync(root + dir, { recursive: true })) {
    if (!/\.(js|tsx?)$/.test(file) || /__tests__|\.test\./.test(file)) continue
    const code = fs.readFileSync(`${root}${dir}/${file}`, 'utf8')
    for (const [, name] of code.matchAll(new RegExp(`\\b${method}\\(\\s*'([\\w:-]+)'`, 'g'))) names.add(name)
  }
  return names
}

for (const [from, to] of [['server', 'src'], ['src', 'server']]) {
  test(`chaque événement émis par ${from}/ est écouté dans ${to}/`, () => {
    const emitted = eventNames(from, 'emit')
    const heard = eventNames(to, 'on(?:ce)?')
    assert.ok(emitted.size > 20, `seulement ${emitted.size} événements lus dans ${from}/`)
    assert.deepStrictEqual([...emitted].filter((name) => !heard.has(name)), [])
  })
}
