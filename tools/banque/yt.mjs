// Recherche YouTube sans clé d'API + vérifications (intégrable, lisible depuis la France, durée).
const H = { 'accept-language': 'fr-FR,fr;q=0.9', 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36', cookie: 'CONSENT=YES+1; SOCS=CAI' }
const sleep = ms => new Promise(r => setTimeout(r, ms))
async function fetchRetry(url, opts) {
  for (let a = 0; ; a++) {
    try { await sleep(250); return await fetch(url, opts) } catch (e) { if (a >= 5) throw e; await sleep(3000 * (a + 1)) }
  }
}

function jsonAfter(html, marker) {
  const i = html.indexOf(marker)
  if (i < 0) return null
  let start = html.indexOf('{', i), depth = 0, inStr = false, esc = false
  for (let j = start; j < html.length; j++) {
    const c = html[j]
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue }
    if (c === '"') inStr = true
    else if (c === '{') depth++
    else if (c === '}' && --depth === 0) return JSON.parse(html.slice(start, j + 1))
  }
  return null
}

function* walk(o) {
  if (!o || typeof o !== 'object') return
  if (o.videoRenderer) yield o.videoRenderer
  for (const v of Object.values(o)) yield* walk(v)
}

const toSec = t => t ? t.split(':').reduce((a, b) => a * 60 + Number(b), 0) : 0

export async function search(q) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetchRetry('https://www.youtube.com/results?hl=fr&gl=FR&search_query=' + encodeURIComponent(q), { headers: H })
    if (r.ok) {
      const data = jsonAfter(await r.text(), 'var ytInitialData')
      return [...walk(data)].slice(0, 12).map(v => ({
        id: v.videoId,
        title: v.title?.runs?.map(x => x.text).join('') ?? '',
        channel: v.ownerText?.runs?.[0]?.text ?? '',
        badge: (v.ownerBadges ?? []).map(b => b.metadataBadgeRenderer?.style).join(','),
        sec: toSec(v.lengthText?.simpleText),
        views: Number((v.viewCountText?.simpleText ?? '').replace(/\D/g, '')) || 0,
      }))
    }
    await sleep(2000)
  }
  throw new Error('search failed ' + q)
}

export async function check(id) {
  const o = await fetchRetry(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${id}`)
  if (!o.ok) return { ok: false, why: 'oembed ' + o.status }
  const html = await (await fetchRetry(`https://www.youtube.com/watch?v=${id}&hl=fr&gl=FR`, { headers: H })).text()
  const p = jsonAfter(html, 'var ytInitialPlayerResponse')
  const st = p?.playabilityStatus
  if (!st) return { ok: true, why: 'no player response', sec: 0 }
  if (st.status !== 'OK' && st.status !== 'LOGIN_REQUIRED') return { ok: false, why: st.status + ' ' + (st.reason ?? '') }
  if (st.playableInEmbed === false) return { ok: false, why: 'not embeddable' }
  const countries = p?.microformat?.playerMicroformatRenderer?.availableCountries
  if (Array.isArray(countries) && countries.length && !countries.includes('FR')) return { ok: false, why: 'pas en FR' }
  return { ok: true, sec: Number(p?.videoDetails?.lengthSeconds) || 0, author: p?.videoDetails?.author }
}

// Exclus quel que soit le thème
export const BANNED = /\b(cover|covered|karaok[eé]|lyrics?|paroles|letra|nightcore|sped ?up|slowed|reverb|8[- ]?bit|piano|guitar|violin|orchestra(l)? ver|acoustic|reaction|r[eé]action|amv|fan ?made|tutorial|tuto|1 hour|10 hours?|\d+ ?h(eure)?s?\b|extended|loop|remix|mashup|medley|parody|parodie|english ver|english dub|fandub|tik ?tok|shorts|lofi|lo-fi|instrumental|off vocal|karaoke|sing ?along|vostfr|ai cover|minecraft|roblox)\b/i

if (process.argv[2] === 'try') {
  const res = await search(process.argv.slice(3).join(' '))
  for (const v of res) console.log(v.id, v.sec + 's', `[${v.channel}]`, v.badge, '|', v.title)
}
