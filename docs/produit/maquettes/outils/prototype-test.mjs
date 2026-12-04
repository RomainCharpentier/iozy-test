// Joue des parties complètes dans le prototype et vérifie ce qui s'affiche.
// `node prototype-test.mjs` : règle proposée (bureau), règle actuelle, puis manette.
// `node prototype-test.mjs captures` : saute la règle actuelle. Refait rendus/proto-*.png.
import { chromium } from 'playwright'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const out = path.join(dir, 'rendus')
const ANS = {
  '🦁 👑 🌅': 'Le Roi Lion', '⚡ 👓 🧙': 'Harry Potter', '🚢 🧊 💔': 'Titanic', '🦖 🏝️ 🚙': 'Jurassic Park',
  '👻 🚫 📞': 'SOS Fantomes', '🍄 🔧 🏰': 'Super Mario Bros', '🧽 🍍 🌊': "Bob l'eponge", '🐉 🟠 🥋': 'Dragon Ball',
  '🏴‍☠️ 👒 🍖': 'One Piece', '❄️ 👸 ⛄': 'La Reine des neiges', '🚗 ⚡ ⏰': 'Retour vers le futur',
  '🐭 ⚡ 🔴': 'Pokemon', '🍩 💛 📺': 'Les Simpson', '⭐ ⚔️ 🌌': 'Star Wars', '🤠 🚀 🧸': 'Toy Story',
}
const browser = await chromium.launch({ args: ['--mute-audio'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('pageerror', (e) => errors.push(String(e)))
await page.goto(pathToFileURL(path.join(dir, 'prototype.html')).href)
await page.addStyleTag({ content: '.g-head{display:none !important}' })
let failures = 0
const check = (cond, label) => { console.log((cond ? 'OK   ' : 'ÉCHEC ') + label); if (!cond) failures++ }

async function playGame({ mode, view, shots }) {
  await page.click(`.pc .opts[data-k="mode"] [data-v="${mode}"]`)
  await page.click(`.pc .opts[data-k="view"] [data-v="${view}"]`)
  await page.click('.pc .opts[data-k="fmt"] [data-v="express"]')
  await page.click('#go')
  for (let q = 0; q < 5; q++) {
    await page.waitForSelector('#answer', { timeout: 30000 })
    const clue = (await page.textContent('.clue')).trim()
    const answer = ANS[clue]
    check(!!answer, `question ${q + 1} : rébus reconnu (${clue})`)
    if (mode === 'rapide' && q === 0) {
      await page.fill('#answer', 'Shrek'); await page.press('#answer', 'Enter')
      await page.waitForTimeout(150)
      const f = await page.textContent('#flash')
      check(/Pas « Shrek »/.test(f) && /encore 2 essais/.test(f), 'essai faux : retour immédiat et 2 essais restants')
      await page.type('#answer', answer.slice(0, 4))
      await page.waitForTimeout(100)
      const sug = await page.$$eval('#sugg div', (d) => d.map((x) => x.textContent))
      check(sug.length > 0, `autocomplétion à 4 caractères : ${sug.join(' | ')}`)
      if (shots) await page.locator('#game').screenshot({ path: path.join(out, `proto-${view}-saisie.png`) })
      await page.fill('#answer', answer)
    } else {
      await page.fill('#answer', answer)
    }
    await page.press('#answer', 'Enter')
    await page.waitForTimeout(150)
    if (mode === 'rapide') {
      const f = await page.textContent('#flash')
      check(/Trouvé en/.test(f), `question ${q + 1} : « ${f.trim()} »`)
      if (shots && q === 1) { await page.waitForTimeout(1500); await page.locator('#game').screenshot({ path: path.join(out, `proto-${view}-trouve.png`) }) }
      await page.click('#skip').catch(() => {})
    } else {
      const f = await page.textContent('#flash')
      check(/Réponse enregistrée/.test(f), `question ${q + 1} : réponse enregistrée sans verdict`)
      await page.click('#skip').catch(() => {})
    }
    await page.waitForSelector('#rv', { timeout: 25000 })
    if (shots && q === 0) await page.locator('#game').screenshot({ path: path.join(out, `proto-${view}-revelation.png`) })
    const rv = await page.textContent('#game')
    check(rv.includes("C'ÉTAIT"), `question ${q + 1} : révélation affichée`)
    await page.click('#rv')
  }
  await page.waitForSelector('#again', { timeout: 30000 })
  const endText = await page.textContent('#game')
  check(/PARTIE TERMINÉE/.test(endText), 'fin de partie affichée')
  if (shots) await page.locator('#game').screenshot({ path: path.join(out, `proto-${view}-fin.png`) })
  const m = await page.textContent('#measures')
  console.log('   mesure :', m.replace(/\s+/g, ' ').slice(-170))
  return endText
}

const t0 = Date.now()
const endR = await playGame({ mode: 'rapide', view: 'bureau', shots: true })
check(/Tu finis/.test(endR), 'règle proposée : place annoncée')
console.log('   durée réelle :', Math.round((Date.now() - t0) / 1000), 's')
if (process.argv[2] !== 'captures') {
  const t1 = Date.now()
  await playGame({ mode: 'actuel', view: 'bureau', shots: false })
  console.log('   durée réelle :', Math.round((Date.now() - t1) / 1000), 's')
}
await playGame({ mode: 'rapide', view: 'manette', shots: true })
const icons = await page.$$eval('#game i[data-i]', (els) => els.length)
check(icons === 0, 'aucune icône laissée sans dessin')
if (errors.length) { console.log('ERREURS', errors); failures++ }
await browser.close()
console.log(failures ? `${failures} échec(s)` : 'tout est passé')
process.exit(failures ? 1 : 0)
