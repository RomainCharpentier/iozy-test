// Relève le niveau sonore que YouTube mesure (loudnessDb) pour chaque extrait YouTube de la banque
// qui n'en a pas encore, et l'écrit dans `loudness`. Usage : node tools/banque/loudness.mjs [--all]
// Une requête à la fois, 1,5 s entre deux : plus vite, YouTube renvoie sa page « trafic inhabituel ».
import fs from 'fs'

const FILE = 'data/questions.json'
const H = {
  cookie: 'CONSENT=YES+1; SOCS=CAI',
  'accept-language': 'fr-FR,fr;q=0.9',
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36',
}
const sleep = ms => new Promise(r => setTimeout(r, ms))

async function loudnessOf(id) {
  for (let attempt = 0; attempt < 6; attempt++) {
    await sleep(1500)
    try {
      const html = await (await fetch(`https://www.youtube.com/watch?v=${id}&hl=fr&gl=FR`, { headers: H })).text()
      if (html.length < 10000) { await sleep(60000 * (attempt + 1)); continue }
      const m = html.match(/"loudnessDb":(-?[\d.]+)/)
      return m ? Math.round(Number(m[1]) * 10) / 10 : null
    } catch { await sleep(2000) }
  }
  return null
}

const bank = JSON.parse(fs.readFileSync(FILE, 'utf8'))
const all = Object.values(bank).flat()
const todo = [...new Set(all.filter(q => process.argv.includes('--all') || q.loudness === undefined)
  .map(q => q.mediaUrl.match(/[?&]v=([\w-]{11})/)?.[1]).filter(Boolean))]
const found = {}
for (const [i, id] of todo.entries()) {
  found[id] = await loudnessOf(id)
  if (i % 50 === 49) console.log(`${i + 1} / ${todo.length}`)
}
let n = 0
for (const q of all) {
  const db = found[q.mediaUrl.match(/[?&]v=([\w-]{11})/)?.[1]]
  if (typeof db === 'number') { q.loudness = db; n++ }
}
fs.writeFileSync(FILE, JSON.stringify(bank, null, 2))
console.log(`${n} extraits mesurés, ${todo.length - Object.values(found).filter(v => v !== null).length} vidéos sans mesure`)
