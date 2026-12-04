// Rend les maquettes : `node render.mjs [page.html ...]` (toutes les pages sans argument).
// - vue galerie pleine page, pour contrôle, dans le dossier temporaire du système ;
// - chaque figure.shot[id] à l'échelle 1 dans ../rendus/<id>.png.
// Sort avec le code 1 si une page écrit une erreur dans la console.
import { chromium } from 'playwright'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pages = process.argv.slice(2).length
  ? process.argv.slice(2)
  : fs.readdirSync(dir).filter((f) => f.endsWith('.html') && f !== 'prototype.html')
const check = path.join(os.tmpdir(), 'iozytest-maquettes-controle')
fs.mkdirSync(check, { recursive: true })
const out = path.join(dir, 'rendus')
const browser = await chromium.launch({ args: ['--mute-audio'] })
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('pageerror', (e) => errors.push(String(e)))
for (const p of pages) {
  const url = pathToFileURL(path.join(dir, p)).href
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(url)
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(check, p.replace('.html', '') + '.png'), fullPage: true })
  await page.setViewportSize({ width: 2000, height: 1200 })
  await page.goto(url + '?render=1')
  await page.waitForTimeout(400)
  const ids = await page.$$eval('figure.shot[id]', (els) => els.map((e) => e.id))
  for (const id of ids) {
    const el = await page.$(`#${id} .device`)
    if (el) await el.screenshot({ path: path.join(out, id + '.png') })
  }
  console.log(p, ids.length, 'rendus')
}
console.log('vues de contrôle :', check)
if (errors.length) console.log('ERREURS', errors)
await browser.close()
process.exit(errors.length ? 1 : 0)
