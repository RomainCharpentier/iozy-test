// Maquette « personnage chibi » : tête de trois quarts, mèches irrégulières qui partent de la raie, appui sur une jambe,
// contour plus épais côté ombre, formes souples ; tenues et accessoires sont des pièces au choix.
// Dessin SVG fait main. <div data-chibi='{"who":"lea","expr":"joie","crop":"tete"}'> est rempli.
(function () {
// Chibi v2 : poses par personnage, coiffures distinctes, ombres teintées, traits effilés.
let seq = 0
const hex = (c) => {
  const n = parseInt(c.slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}
const mix = (a, b, t) => {
  const A = hex(a)
  const B = hex(b)
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
const SHADOW = '#3d2a86'
const WARM = '#fff4e6'
const dk = (c, t) => mix(c, SHADOW, t) // ombre teintée violet
const lt = (c, t) => mix(c, WARM, t) // lumière chaude
const ln = (c) => mix(c, '#24123c', 0.62) // trait : la couleur, assombrie vers l'aubergine
const skDk = (c, t) => mix(c, '#d0708e', t) // ombre de peau rosée

const PEOPLE = {
  // Léa, la fan de musique : casque à oreilles de chat, barrette étoile, clin d'œil et V de la victoire
  lea: { skin: '#ffe0cf', hair: '#ff8fc4', style: 'long', cloth: '#9b7dff', iris: '#9a5cff', acc: '#43d6e6', eye: 'fille', pose: 'salut', outfit: 'sweat', phones: 'chat', extras: ['etoile'], sig: 'clin', scale: 1 },
  // Paul, le sûr de lui : casquette à l'envers, blouson de sport sur un t-shirt, sourire en coin, pansement
  paul: { skin: '#dca27c', hair: '#5a3b52', style: 'epis', cloth: '#2f6fd6', iris: '#22b07a', acc: '#ff4f64', eye: 'garcon', pose: 'poing', outfit: 'blouson', phones: 'aucun', extras: ['casquette', 'pansement'], sig: 'malin', scale: 1 },
  // Mina, la timide : grandes lunettes rondes, gilet à col rond, plus petite
  mina: { skin: '#ffe6d6', hair: '#3a4a9a', style: 'hime', cloth: '#ffad3d', iris: '#e8692e', acc: '#ff5c9a', eye: 'fille', pose: 'joues', outfit: 'gilet', phones: 'aucun', extras: ['lunettes'], sig: 'timide', scale: 0.93 },
  // Théo, le clown : gros casque de DJ, t-shirt rayé, taches de rousseur, sourire à dents du bonheur, plus grand
  theo: { skin: '#ffe7d4', hair: '#ffd257', style: 'boucles', cloth: '#5bd17d', iris: '#3a7cf0', acc: '#a98fff', eye: 'garcon', pose: 'bravo', outfit: 'rayures', phones: 'dj', extras: ['taches'], sig: 'rire', scale: 1.05 },
}

// Trait effilé : Bézier cubique épaissie au milieu, pointue aux deux bouts
function taper(x0, y0, ax, ay, bx, by, x1, y1, w) {
  const n = 18
  const L = []
  const R = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const u = 1 - t
    const x = u * u * u * x0 + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * x1
    const y = u * u * u * y0 + 3 * u * u * t * ay + 3 * u * t * t * by + t * t * t * y1
    const dx = 3 * u * u * (ax - x0) + 6 * u * t * (bx - ax) + 3 * t * t * (x1 - bx)
    const dy = 3 * u * u * (ay - y0) + 6 * u * t * (by - ay) + 3 * t * t * (y1 - by)
    const len = Math.hypot(dx, dy) || 1
    const h = (w / 2) * Math.sin(Math.PI * t) ** 0.8
    L.push(`${(x - (dy / len) * h).toFixed(1)} ${(y + (dx / len) * h).toFixed(1)}`)
    R.push(`${(x + (dy / len) * h).toFixed(1)} ${(y - (dx / len) * h).toFixed(1)}`)
  }
  return `M${L.join(' L')} L${R.reverse().join(' L')} Z`
}
const tap = (a, fill, op = 1) => `<path d="${taper(...a)}" fill="${fill}"${op < 1 ? ` opacity="${op}"` : ''}/>`

// ---------- Coiffures ----------
// Frange = suite de mèches (creux V, pointe T, inclinaison) refermée par le dessus du crâne.
const HAIR = {
  long: {
    V: [[88, 200], [104, 170], [128, 152], [168, 142], [204, 140], [240, 132], [272, 156], [312, 200]],
    T: [[94, 248, -4], [116, 212, -6], [150, 222, -14], [186, 208, -10], [224, 200, -8], [258, 212, -2], [298, 242, 6]],
    top: 'C318 124 306 90 272 78 C258 72 246 76 240 86 C228 66 192 58 160 66 C120 76 82 122 88 200',
    part: [242, 88],
    ahoge: true,
  },
  epis: {
    V: [[88, 192], [104, 166], [130, 156], [166, 146], [196, 150], [232, 150], [266, 164], [312, 192]],
    T: [[90, 230, -10], [118, 202, -8], [146, 224, -12], [182, 196, -6], [214, 214, -4], [250, 196, 2], [294, 228, 10]],
    top: 'C320 128 306 94 276 80 C262 74 250 78 244 86 C232 68 194 60 162 68 C120 78 82 120 88 192',
    part: [246, 88],
    sharp: true,
  },
  hime: {
    V: [[90, 204], [118, 198], [150, 201], [178, 196], [214, 199], [246, 196], [310, 204]],
    T: [[104, 214, -2], [134, 208, -3], [164, 212, -2], [196, 207, -3], [230, 211, -2], [278, 215, 2]],
    top: 'C322 126 308 92 270 78 C244 68 222 70 204 76 C186 68 156 68 132 78 C98 94 84 136 90 204',
    part: [204, 78],
  },
  boucles: {
    V: [[88, 196], [114, 176], [146, 172], [194, 168], [228, 174], [272, 172], [312, 196]],
    T: [[100, 226, 0], [130, 204, 0], [170, 214, 0], [212, 198, 0], [250, 210, 0], [294, 224, 0]],
    top: 'C326 152 320 120 304 108 C312 86 296 66 276 74 C270 52 244 46 230 58 C220 40 186 42 176 58 C160 46 132 52 128 74 C106 68 90 84 98 104 C82 118 80 152 88 196',
    part: [204, 62],
    round: true,
    ahoge: true,
  },
}

function fringe(style) {
  const H = HAIR[style]
  let d = `M${H.V[0][0]} ${H.V[0][1]}`
  for (let i = 0; i < H.T.length; i++) {
    const [vx, vy] = H.V[i]
    const [tx, ty, lean] = H.T[i]
    const [nx, ny] = H.V[i + 1]
    if (H.round) {
      d += ` C${vx} ${vy + (ty - vy) * 0.8} ${tx - 12} ${ty} ${tx} ${ty} C${tx + 12} ${ty} ${nx} ${ny + (ty - ny) * 0.8} ${nx} ${ny}`
    } else if (H.sharp) {
      d += ` C${vx + 2} ${vy + (ty - vy) * 0.5} ${tx - lean * 0.4 - 2} ${ty - 10} ${tx} ${ty} C${tx + 2 - lean * 0.2} ${ty - 14} ${nx - 1} ${ny + (ty - ny) * 0.45} ${nx} ${ny}`
    } else {
      d += ` C${vx + 2} ${vy + (ty - vy) * 0.7} ${tx - lean - 3} ${ty - 2} ${tx} ${ty} C${tx + (nx - tx) * 0.3 + lean * 0.3} ${ty - 8} ${nx - 1} ${ny + (ty - ny) * 0.55} ${nx} ${ny}`
    }
  }
  return `${d} ${H.top} Z`
}

// Mèches fines (traits sombres) qui descendent vers chaque pointe, et reflets clairs en coups de pinceau
function hairDetail(style, hr) {
  const H = HAIR[style]
  const dark = dk(hr, 0.55)
  let out = ''
  const [px, py] = H.part
  H.T.forEach(([tx, ty], i) => {
    const sx = px + (tx - px) * 0.22
    const sy = py + 10 + Math.abs(tx - px) * 0.05
    const bow = (tx - px) * 0.35
    const end = ty - 12 - (i % 3) * 14
    out += tap([sx, sy, sx + bow, sy + 20, tx + bow * 0.25, end - 34, tx + (tx < px ? 3 : -3), end, 2.2 + (i % 2) * 1.2], dark, 0.5)
  })
  // mèches secondaires plus courtes, entre deux pointes
  H.V.slice(1, -1).forEach(([vx, vy], i) => {
    if (i % 2) return
    const bow = (vx - px) * 0.3
    out += tap([px + (vx - px) * 0.4, py + 22, vx + bow * 0.4, py + 40, vx + bow * 0.1, vy - 24, vx, vy - 6, 1.8], dark, 0.35)
  })
  const light = lt(hr, 0.75)
  out += tap([116, 134, 128, 118, 146, 110, 164, 110, 7], light, 0.9)
  out += tap([174, 114, 188, 106, 206, 106, 220, 110, 6], light, 0.9)
  out += tap([232, 112, 248, 114, 262, 122, 272, 132, 7], light, 0.9)
  out += tap([140, 140, 146, 134, 152, 130, 158, 128, 3], light, 0.8)
  return out
}

function backHair(p, id) {
  const hr = p.hair
  const fill = `url(#${id}b)`
  const stroke = `stroke="${ln(hr)}" stroke-width="2.2" stroke-linejoin="round"`
  if (p.style === 'long')
    return `<path d="M86 190 C70 90 330 90 314 190 C330 250 318 300 338 344 C346 362 358 374 374 382 C354 392 338 388 328 378 C332 394 328 406 318 418 C306 400 300 386 292 374 L110 374 C104 388 96 402 84 416 C78 402 76 390 78 378 C66 386 50 390 30 384 C48 374 62 358 68 340 C80 300 72 240 86 190 Z" fill="${fill}" ${stroke}/>
      ${tap([98, 240, 96, 300, 84, 340, 50, 380, 4], dk(hr, 0.6), 0.45)}${tap([112, 290, 108, 330, 100, 364, 86, 406, 3.5], dk(hr, 0.6), 0.45)}
      ${tap([302, 240, 306, 300, 322, 340, 362, 380, 4], dk(hr, 0.6), 0.45)}${tap([290, 290, 296, 330, 306, 364, 316, 408, 3.5], dk(hr, 0.6), 0.45)}`
  if (p.style === 'hime')
    return `<path d="M204 28 C230 28 242 52 236 74 C232 92 214 102 200 100 C182 98 164 88 166 66 C168 44 184 28 204 28 Z" fill="url(#${id}h)" ${stroke}/>
      ${tap([214, 36, 196, 44, 186, 64, 194, 92, 2.4], dk(hr, 0.5), 0.5)}${tap([226, 46, 220, 60, 214, 76, 210, 94, 2], dk(hr, 0.5), 0.45)}
      <path d="${taper(232, 60, 250, 58, 256, 40, 244, 30, 5)}" fill="${hr}" stroke="${ln(hr)}" stroke-width="1.8" stroke-linejoin="round"/>
      ${tap([180, 50, 186, 40, 198, 36, 208, 38, 6], lt(hr, 0.6), 0.8)}
      <path d="M92 196 C72 80 328 80 308 196 C314 230 310 256 300 272 C280 282 260 270 250 262 L150 262 C140 270 118 282 100 272 C90 256 86 230 92 196 Z" fill="${fill}" ${stroke}/>`
  return `<path d="M90 196 C72 80 328 80 310 196 C312 230 300 250 290 258 L110 258 C100 250 88 230 90 196 Z" fill="${fill}" ${stroke}/>`
}

function sideLocks(p, id) {
  const hr = p.hair
  const s = `fill="url(#${id}h)" stroke="${ln(hr)}" stroke-width="2.2" stroke-linejoin="round"`
  if (p.style === 'long')
    return `<path d="M94 176 C86 230 92 280 80 330 C94 318 100 300 104 284 C108 312 104 330 98 344 C114 326 122 290 122 240 C122 214 120 192 118 172 Z" ${s}/>
      <path d="M306 176 C314 230 308 280 320 330 C306 318 300 300 296 284 C292 312 296 330 302 344 C286 326 278 290 278 240 C278 214 280 192 282 172 Z" ${s}/>`
  if (p.style === 'hime')
    return `<path d="M92 184 C86 228 88 268 98 300 C102 310 112 316 124 312 C116 306 114 298 118 290 C120 252 118 220 124 180 Z" ${s}/>
      <path d="M308 184 C316 228 314 270 304 304 C300 314 288 320 274 314 C284 308 284 300 280 292 C278 254 280 222 276 180 Z" ${s}/>
      ${tap([104, 206, 100, 240, 102, 272, 110, 302, 2.5], dk(hr, 0.5), 0.5)}${tap([296, 206, 302, 240, 300, 276, 290, 306, 2.5], dk(hr, 0.5), 0.5)}
      <path d="M170 98 C186 88 214 88 230 98" stroke="${p.acc}" stroke-width="9" fill="none" stroke-linecap="round"/>
      <path d="M200 92 l-16 -12 l2 20 z M200 92 l16 -12 l-2 20 z" fill="${p.acc}" stroke="${ln(p.acc)}" stroke-width="2" stroke-linejoin="round"/>`
  if (p.style === 'epis')
    return `<path d="M92 180 C86 204 90 226 98 246 L108 232 C108 214 112 196 116 178 Z" ${s}/><path d="M308 180 C314 204 310 226 302 246 L292 232 C292 214 288 196 284 178 Z" ${s}/>`
  return `<path d="M92 184 C82 206 86 230 100 242 C102 230 108 220 104 210 C112 202 114 190 114 180 Z" ${s}/><path d="M308 184 C318 206 314 230 300 242 C298 230 292 220 296 210 C288 202 286 190 286 180 Z" ${s}/>`
}

// ---------- Visage ----------
function eye(cx, cy, p, expr, flip, look = 0) {
  const ink = '#33193e'
  const s = flip ? -1 : 1
  const X = (x) => cx + x * s
  const T = (x, y) => `${X(x)} ${cy + y}`
  const tp = (pts, w) => taper(...pts.map((v, i) => (i % 2 ? cy + v : X(v))), w)
  const girl = p.eye === 'fille'
  if (expr === 'rire')
    return `<path d="${tp([-22, 6, -14, -14, 12, -16, 22, 4], 7)}" fill="${ink}"/>`
  const id = `e${++seq}`
  const top = girl ? -24 : -20
  const shape = `M${T(-22, -8)} C${T(-16, top)} ${T(16, top - 2)} ${T(22, -10)} C${T(24, 10)} ${T(14, 28)} ${T(0, 28)} C${T(-14, 28)} ${T(-24, 10)} ${T(-22, -8)} Z`
  const sur = expr === 'surpris'
  const rx = girl ? 18 : 16
  const ry = sur ? 20 : girl ? 25 : 23
  return `<defs><clipPath id="${id}"><path d="${shape}"/></clipPath>
    <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(p.iris, '#120a2a', 0.6)}"/><stop offset=".45" stop-color="${p.iris}"/><stop offset=".85" stop-color="${lt(p.iris, 0.45)}"/><stop offset="1" stop-color="${lt(p.iris, 0.7)}"/></linearGradient></defs>
    <path d="${shape}" fill="#fff"/>
    <g clip-path="url(#${id})">
      <path d="${shape}" fill="${dk('#ffffff', 0.25)}" opacity=".5" transform="translate(0 -8)"/>
      <ellipse cx="${X(1) + look}" cy="${cy + 4}" rx="${rx}" ry="${ry}" fill="url(#${id}g)"/>
      <ellipse cx="${X(1) + look}" cy="${cy + 4}" rx="${rx}" ry="${ry}" fill="none" stroke="${mix(p.iris, '#120a2a', 0.55)}" stroke-width="1.6"/>
      <ellipse cx="${X(1) + look}" cy="${cy + 1}" rx="${sur ? 5.5 : 8}" ry="${sur ? 6.5 : 11}" fill="${mix(p.iris, '#0b0618', 0.75)}"/>
      <path d="M${T(-13, 17)} C${T(-7, 28)} ${T(9, 28)} ${T(15, 17)} C${T(7, 23)} ${T(-5, 23)} ${T(-13, 17)} Z" fill="${lt(p.iris, 0.85)}" opacity=".9"/>
    </g>
    <path d="${tp([-27, -2, -20, top - 2, 14, top - 6, 26, -12], girl ? 7 : 5.5)}" fill="${ink}"/>
    ${girl ? `<path d="${tp([-20, -20, -27, -19, -33, -17, -38, -21], 3.5)}" fill="${ink}"/><path d="${tp([-24, -12, -30, -11, -35, -8, -40, -8], 3)}" fill="${ink}"/>` : ''}
    <path d="${tp([-8, 27, -14, 26, -18, 22, -20, 18], 2.2)}" fill="${ink}" opacity=".6"/>
    <ellipse cx="${cx - 6 + look}" cy="${cy - 5}" rx="6" ry="8" fill="#fff" transform="rotate(-20 ${cx - 6 + look} ${cy - 5})"/>
    <circle cx="${cx + 9 + look}" cy="${cy + 12}" r="2.8" fill="#fff"/>
    <path d="M${cx + 7 + look} ${cy - 3} l1.1 3.2 3.2 1.1 -3.2 1.1 -1.1 3.2 -1.1 -3.2 -3.2 -1.1 3.2 -1.1Z" fill="#fff" opacity=".9"/>`
}

function brows(p, expr) {
  const c = mix(p.hair, '#1c0d2e', 0.78)
  const B = {
    clin: [[-22, -38, -12, -46, 6, -46, 16, -40], [-22, -34, -12, -38, 6, -38, 16, -34]],
    malin: [[-22, -34, -12, -38, 6, -38, 16, -36], [-22, -42, -12, -52, 6, -52, 16, -46]],
    timide: [[-20, -46, -10, -46, 4, -42, 14, -36]],
    joie: [[-22, -36, -12, -44, 6, -44, 16, -38]],
    rire: [[-22, -38, -12, -48, 6, -48, 16, -40]],
    surpris: [[-22, -46, -12, -56, 6, -56, 16, -48]],
    triste: [[-20, -52, -10, -50, 4, -44, 14, -38]],
  }[expr]
  return [false, true]
    .map((flip) => {
      const cx = flip ? 240 : 150
      const s = flip ? -1 : 1
      const a = B[flip ? B.length - 1 : 0]
      return tap([...a.map((v, i) => (i % 2 ? 236 + v : cx - v * s)), 4.5], c, 0.95).replace('d="', 'd="')
    })
    .join('')
}

function mouth(expr, p) {
  const red = '#8c2846'
  if (expr === 'clin')
    return `<path d="M189 276 C192 290 208 290 211 276 C204 279 196 279 189 276 Z" fill="${red}"/><path d="M201 282 C200 292 214 294 213 284 Z" fill="#ff7f9c" stroke="${red}" stroke-width="1.6" stroke-linejoin="round"/>`
  if (expr === 'malin') return tap([186, 282, 196, 286, 208, 284, 216, 272, 4.5], red) + tap([212, 274, 216, 272, 218, 270, 219, 266, 2], red)
  if (expr === 'timide') return `<path d="M192 284 q4 -3 8 0 q4 3 8 0" stroke="${red}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`
  if (expr === 'surpris') return `<ellipse cx="200" cy="284" rx="7" ry="9" fill="${red}"/><ellipse cx="200" cy="288" rx="4" ry="3.5" fill="#ff8fa6"/>`
  if (expr === 'triste') return tap([190, 286, 194, 280, 206, 280, 210, 286, 3.2], red)
  if (expr === 'rire')
    return `<path d="M184 274 C190 296 210 296 216 274 Z" fill="${red}" stroke="${red}" stroke-width="2" stroke-linejoin="round"/><path d="M186 276 L214 276 L213 280 L187 280 Z" fill="#fff"/>${p && p.extras.includes('taches') ? '<path d="M199 276 L201 276 L201 280 L199 280 Z" fill="#8c2846"/>' : ''}<path d="M192 288 C196 292 204 292 208 288 C204 284 196 284 192 288 Z" fill="#ff8fa6"/>`
  return `<path d="M189 276 C192 290 208 290 211 276 C204 279 196 279 189 276 Z" fill="${red}"/><path d="M195 284 C198 287 202 287 205 284 C202 282 198 282 195 284 Z" fill="#ff8fa6"/>`
}

// ---------- Corps ----------
// Membre = tube souple : un trait épais coloré par-dessus un trait plus épais sombre (le contour)
function limb(d, w, fill, line, hi) {
  return `<path d="${d}" stroke="${line}" stroke-width="${w + 4.4}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${d}" stroke="${fill}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    ${hi ? `<path d="${d}" stroke="${hi}" stroke-width="${w * 0.22}" fill="none" stroke-linecap="round" opacity=".55" transform="translate(-${w * 0.2} -${w * 0.18})"/>` : ''}`
}

function hand(x, y, rot, kind, sk) {
  const line = ln(skDk(sk, 0.4))
  const fill = sk
  const sh = skDk(sk, 0.35)
  const body =
    kind === 'v'
      ? `<path d="M-9 8 C-12 0 -10 -6 -6 -8 L-10 -24 C-11 -29 -4 -30 -3 -25 L0 -11 L3 -27 C4 -31 11 -30 9 -25 L6 -8 C10 -6 14 -2 12 4 C10 10 4 13 -2 12 C-6 12 -8 10 -9 8 Z" fill="${fill}" stroke="${line}" stroke-width="2.2" stroke-linejoin="round"/>
         <path d="M-6 6 C-2 9 4 9 8 6" stroke="${sh}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".6"/>`
      : kind === 'poing'
      ? `<path d="M-11 -6 C-12 -14 -2 -16 6 -14 C13 -12 14 -2 12 6 C10 12 -4 13 -9 8 C-12 4 -11 0 -11 -6 Z" fill="${fill}" stroke="${line}" stroke-width="2.2" stroke-linejoin="round"/>
         <path d="M-4 -12 C-4 -8 -4 -6 -3 -3 M3 -12 C3 -8 3 -6 4 -3" stroke="${line}" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".7"/>
         <path d="M-11 0 C-7 2 -4 6 -6 10" stroke="${line}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`
      : `<path d="M-9 8 C-12 0 -11 -8 -8 -12 C-7 -18 -2 -18 -2 -13 L-2 -17 C-1 -22 4 -22 4 -17 L5 -15 C6 -20 11 -19 10 -14 L10 -6 C13 -10 18 -8 15 -2 C13 4 9 11 2 12 C-4 13 -8 12 -9 8 Z" fill="${fill}" stroke="${line}" stroke-width="2.2" stroke-linejoin="round"/>
         <path d="M-2 -12 L-2 -4 M4 -14 L4 -5" stroke="${line}" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".55"/>
         <path d="M-6 6 C-2 9 4 9 8 6" stroke="${sh}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".6"/>`
  return `<g transform="translate(${x} ${y}) rotate(${rot})">${body}</g>`
}

// Poses : bras (épaule, coude, main), angle de la main, sorte de main, mains devant le visage, inclinaison de la tête
// Chaque bras : épaule, coude (point de contrôle), poignet, puis main (position, angle, sorte)
const POSES = {
  salut: { tilt: -6, L: [160, 334, 112, 362, 144, 402, 150, 412, 160, 'poing'], R: [240, 334, 300, 334, 314, 256, 318, 238, -12, 'v'] },
  poing: { tilt: 5, L: [160, 334, 138, 376, 142, 408, 143, 420, 175, 'poing'], R: [240, 334, 322, 352, 328, 270, 330, 256, -8, 'poing'] },
  joues: { tilt: -3, front: true, L: [160, 334, 100, 352, 120, 298, 122, 284, 10, 'ouverte'], R: [240, 334, 300, 352, 280, 298, 278, 284, -10, 'ouverte'] },
  bravo: { tilt: 0, L: [160, 334, 112, 326, 90, 234, 86, 218, -15, 'ouverte'], R: [240, 334, 288, 326, 310, 234, 314, 218, 15, 'ouverte'] },
}

// Manche : forme pleine qui s'affine de l'épaule au poignet, un peu bombée au coude, bouts arrondis
function sleevePath(x0, y0, cx, cy, x1, y1, w0, w1, t0 = 0, t1 = 1) {
  const n = 22
  const L = []
  const R = []
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n
    const u = 1 - t
    const x = u * u * x0 + 2 * u * t * cx + t * t * x1
    const y = u * u * y0 + 2 * u * t * cy + t * t * y1
    const dx = 2 * u * (cx - x0) + 2 * t * (x1 - cx)
    const dy = 2 * u * (cy - y0) + 2 * t * (y1 - cy)
    const len = Math.hypot(dx, dy) || 1
    const h = (w0 + (w1 - w0) * t) / 2 + 2.5 * Math.sin(Math.PI * t)
    L.push([x - (dy / len) * h, y + (dx / len) * h])
    R.push([x + (dy / len) * h, y - (dx / len) * h])
  }
  const f = ([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`
  const r1 = (w0 + (w1 - w0) * t1) / 2
  const r0 = (w0 + (w1 - w0) * t0) / 2
  return `M${L.map(f).join(' L')} A${r1} ${r1} 0 0 0 ${f(R[n])} L${R.slice().reverse().map(f).join(' L')} A${r0} ${r0} 0 0 0 ${f(L[0])} Z`
}

// Accessoires du visage : lunettes, pansement, taches de rousseur
function faceExtras(p, skl) {
  let out = ''
  if (p.extras.includes('taches'))
    for (const [x, y] of [[126, 258], [133, 264], [123, 268], [139, 256], [262, 258], [254, 264], [266, 268], [248, 256]])
      out += `<circle cx="${x}" cy="${y}" r="2" fill="${skDk(p.skin, 0.55)}" opacity=".75"/>`
  if (p.extras.includes('pansement'))
    out += `<g transform="translate(256 276) rotate(-20)"><rect x="-15" y="-6" width="30" height="12" rx="6" fill="#f6d2ad" stroke="${skl}" stroke-width="1.8"/><rect x="-5" y="-6" width="10" height="12" fill="#eec29a"/><circle cx="-2" cy="-2" r=".9" fill="${skl}"/><circle cx="2" cy="2" r=".9" fill="${skl}"/></g>`
  if (p.extras.includes('lunettes')) {
    const fr = '#5b2f4f'
    out += `<path d="M122 236 C120 214 136 206 150 207 C166 208 176 218 175 238 C174 258 162 268 148 268 C132 268 123 256 122 236 Z" fill="#fff" fill-opacity=".1" stroke="${fr}" stroke-width="4.5"/>
      <path d="M208 236 C206 212 224 205 241 206 C260 207 272 218 271 238 C270 260 256 270 240 270 C222 270 209 258 208 236 Z" fill="#fff" fill-opacity=".1" stroke="${fr}" stroke-width="4.5"/>
      <path d="M175 234 C184 226 199 226 208 234" stroke="${fr}" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M123 230 L112 226 M271 230 L296 224" stroke="${fr}" stroke-width="4" stroke-linecap="round"/>
      ${tap([130, 224, 134, 216, 141, 212, 149, 211, 4], '#fff', 0.8)}${tap([217, 224, 222, 215, 230, 211, 240, 210, 4], '#fff', 0.8)}`
  }
  return out
}

// Accessoires de tête : barrette étoile, casquette à l'envers, casques posés sur la tête
function headGear(p, id) {
  const ac = p.acc
  let out = ''
  if (p.extras.includes('etoile')) {
    const st = Array.from({ length: 10 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 5
      const rr = i % 2 ? 6 : 14
      return `${(266 + rr * Math.cos(a)).toFixed(1)} ${(158 + rr * Math.sin(a)).toFixed(1)}`
    })
    out += `<path d="M${st.join(' L')} Z" fill="#ffd257" stroke="${ln('#ffd257')}" stroke-width="3.4" stroke-linejoin="round" transform="rotate(12 266 158)"/>${tap([260, 154, 262, 150, 265, 148, 268, 148, 2.4], '#fff', 0.9)}`
  }
  if (p.extras.includes('casquette')) {
    const c = ac
    out += `<path d="M248 106 C290 84 336 92 352 114 C324 112 296 116 268 128 Z" fill="${dk(c, 0.25)}" stroke="${ln(c)}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M84 176 C66 34 334 32 316 174 C272 152 130 154 84 176 Z" fill="url(#${id}k)" stroke="${ln(c)}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M204 58 C202 96 198 128 196 154 M152 78 C138 106 130 134 126 160 M254 76 C266 104 272 134 274 158" stroke="${ln(c)}" stroke-width="1.6" fill="none" opacity=".45"/>
      <circle cx="204" cy="58" r="5.5" fill="${dk(c, 0.3)}" stroke="${ln(c)}" stroke-width="1.6"/>
      <path d="M176 158 C178 136 222 136 224 158 Z" fill="${dk(p.hair, 0.2)}" stroke="${ln(c)}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M176 148 L224 148" stroke="#f6f4ff" stroke-width="4" stroke-linecap="round"/>
      ${tap([116, 134, 130, 104, 154, 86, 184, 80, 7], lt(c, 0.6), 0.8)}`
  }
  if (p.phones === 'chat' || p.phones === 'dj') {
    const dj = p.phones === 'dj'
    const band = dj ? 'M90 214 C66 30 334 30 310 214' : 'M96 196 C80 74 320 74 304 196'
    const cw = dj ? 24 : 17
    const ch = dj ? 30 : 23
    const ear = (x, sgn) =>
      `<path d="M${x - 24 * sgn} 110 C${x - 28 * sgn} 90 ${x - 22 * sgn} 70 ${x - 12 * sgn} 60 C${x - 6 * sgn} 58 ${x + 12 * sgn} 74 ${x + 20 * sgn} 94 C${x + 8 * sgn} 98 ${x - 8 * sgn} 104 ${x - 24 * sgn} 110 Z" fill="url(#${id}a)" stroke="${ln(ac)}" stroke-width="2.2" stroke-linejoin="round"/><path d="M${x - 15 * sgn} 100 C${x - 18 * sgn} 88 ${x - 14 * sgn} 78 ${x - 10 * sgn} 72 C${x - 4 * sgn} 76 ${x + 4 * sgn} 86 ${x + 7 * sgn} 94 C${x} 96 ${x - 8 * sgn} 98 ${x - 15 * sgn} 100 Z" fill="#ff9ec4"/>`
    const cup = (x, k = 1) =>
      `<ellipse cx="${x}" cy="238" rx="${cw * k}" ry="${ch}" fill="url(#${id}a)" stroke="${ln(ac)}" stroke-width="2.4"/>
       <ellipse cx="${x}" cy="238" rx="${(cw - 8) * k}" ry="${ch - 9}" fill="${dk(ac, 0.25)}" opacity=".6"/>
       ${tap([x - cw + 6, 246, x - cw + 4, 230, x - cw + 10, 220, x - 2, 216, 4], '#fff', 0.7)}
       ${dj ? `<circle cx="${x}" cy="238" r="5" fill="#fff" opacity=".85"/>` : ''}`
    out += `<path d="${band}" stroke="${ln(ac)}" stroke-width="${dj ? 17 : 12}" fill="none" stroke-linecap="round"/>
      <path d="${band}" stroke="${dk(ac, 0.2)}" stroke-width="${dj ? 12 : 8}" fill="none" stroke-linecap="round"/>
      <path d="${band}" stroke="${lt(ac, 0.5)}" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".7" transform="translate(-2 -3)"/>
      ${dj ? '' : ear(128, 1) + ear(272, -1)}${cup(dj ? 94 : 98, 0.78)}${cup(dj ? 310 : 306)}`
  }
  return out
}

// Tenues : décor du buste (le buste lui-même est commun), couleur des revers de manche
function outfitDetails(p, id, clL) {
  const cl = p.cloth
  const ac = p.acc
  if (p.outfit === 'blouson')
    return `<path d="M180 300 L220 300 L224 440 L176 440 Z" fill="#f6f4ff"/>
      <path d="M180 300 L176 440 M220 300 L224 440" stroke="${clL}" stroke-width="2.4"/>
      <path d="M184 302 C190 316 210 316 216 302" stroke="${dk('#f6f4ff', 0.25)}" stroke-width="3" fill="none"/>
      <path d="M152 314 C176 330 224 330 248 314" stroke="${dk(cl, 0.4)}" stroke-width="9" fill="none" stroke-linecap="round"/>
      <path d="M152 314 C176 330 224 330 248 314" stroke="#f6f4ff" stroke-width="2" fill="none" stroke-linecap="round" transform="translate(0 2)"/>
      <path d="M142 424 C166 438 234 438 258 424 L260 432 C234 448 166 448 140 432 Z" fill="${dk(cl, 0.35)}"/>
      <path d="M142 428 C166 441 234 441 258 428" stroke="#f6f4ff" stroke-width="2.4" fill="none"/>
      <circle cx="172" cy="372" r="11" fill="${ac}" stroke="${ln(ac)}" stroke-width="2"/><path d="M168 366 L176 378 M176 366 L168 378" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="222" cy="342" r="2.6" fill="${lt(cl, 0.7)}"/><circle cx="222" cy="364" r="2.6" fill="${lt(cl, 0.7)}"/>`
  if (p.outfit === 'gilet')
    return `<path d="M200 312 L200 440" stroke="${clL}" stroke-width="2.2"/>
      ${[338, 364, 390, 416].map((y) => `<circle cx="208" cy="${y}" r="4" fill="${ac}" stroke="${ln(ac)}" stroke-width="1.6"/>`).join('')}
      <path d="M162 302 C150 320 168 340 198 318 C188 312 176 306 162 302 Z" fill="#fbf9ff" stroke="${ln('#d9d5ef')}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M238 302 C250 320 232 340 202 318 C212 312 224 306 238 302 Z" fill="#f1eefc" stroke="${ln('#d9d5ef')}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M162 404 L186 404 L186 422 L162 422 Z M214 404 L238 404 L238 422 L214 422 Z" fill="${dk(cl, 0.12)}" stroke="${clL}" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M142 424 C166 438 234 438 258 424 L260 432 C234 448 166 448 140 432 Z" fill="${dk(cl, 0.25)}"/>`
  if (p.outfit === 'rayures')
    return `<path d="M154 322 C150 300 250 300 246 322 C254 354 264 400 260 432 C234 448 166 448 140 432 C136 400 146 354 154 322 Z" fill="url(#${id}t)" opacity=".9"/>
      <path d="M160 312 C180 328 220 328 240 312" stroke="${dk(cl, 0.35)}" stroke-width="8" fill="none" stroke-linecap="round"/>`
  // sweat à capuche (par défaut)
  return `<path d="M142 424 C166 438 234 438 258 424 L260 432 C234 448 166 448 140 432 Z" fill="${dk(cl, 0.25)}"/>
    <path d="M162 392 C186 384 214 384 238 392 C240 404 240 414 238 424 C214 430 186 430 162 424 C160 412 160 402 162 392 Z" fill="${dk(cl, 0.12)}" stroke="${clL}" stroke-width="2" stroke-linejoin="round"/>
    ${tap([168, 396, 186, 390, 214, 390, 232, 396, 2.4], lt(cl, 0.5), 0.8)}
    <g transform="translate(226 366) rotate(8)" fill="${lt(cl, 0.75)}" opacity=".9"><ellipse cx="0" cy="12" rx="5.5" ry="4.2" transform="rotate(-20 0 12)"/><ellipse cx="14" cy="8" rx="5.5" ry="4.2" transform="rotate(-20 14 8)"/><path d="M4 12 L4 -6 L18 -10 L18 8 L16 8 L16 -6 L6 -3 L6 12 Z"/></g>
    <path d="M186 318 C186 330 182 342 184 352 M214 318 C216 332 214 342 218 352" stroke="#fbf9ff" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <circle cx="184" cy="356" r="4.5" fill="url(#${id}a)"/><circle cx="218" cy="356" r="4.5" fill="url(#${id}a)"/>`
}

function draw(p, o = {}) {
  const id = `c${++seq}`
  const expr = o.expr || p.sig || 'joie'
  const pose = POSES[o.pose || p.pose]
  const { skin: sk, hair: hr, cloth: cl, acc: ac } = p
  const FACE = 'M104 170 C100 246 140 300 188 306 C250 310 300 262 296 170'
  const FR = fringe(p.style)
  const rad = (gid, a, b, c, cx = 0.36, cy = 0.28, r = 0.85) =>
    `<radialGradient id="${gid}" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`
  const defs = `<defs>
    ${rad(`${id}h`, lt(hr, 0.35), hr, dk(hr, 0.3))}
    ${rad(`${id}s`, lt(sk, 0.35), sk, skDk(sk, 0.18), 0.4, 0.35, 0.75)}
    ${rad(`${id}c`, lt(cl, 0.3), cl, dk(cl, 0.3), 0.32, 0.15, 0.95)}
    ${rad(`${id}a`, lt(ac, 0.45), ac, dk(ac, 0.3), 0.32, 0.28, 0.85)}
    ${rad(`${id}k`, lt(ac, 0.4), ac, dk(ac, 0.35), 0.35, 0.2, 0.9)}
    <pattern id="${id}t" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(-4)"><rect width="20" height="10" fill="transparent"/><rect y="10" width="20" height="9" fill="${lt(cl, 0.85)}"/></pattern>
    <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${dk(hr, 0.3)}"/><stop offset="1" stop-color="${dk(hr, 0.5)}"/></linearGradient>
    <clipPath id="${id}f"><path d="${FACE} Z"/></clipPath>
    <clipPath id="${id}r"><path d="${FR}"/></clipPath>
    <filter id="${id}o" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">
      <feMorphology in="SourceAlpha" operator="dilate" radius="${o.crop ? 2 : 2.6}" result="d"/>
      <feFlood flood-color="#1c0f30"/>
      <feComposite in2="d" operator="in" result="out0"/>
      <feOffset in="out0" dx="${o.crop ? 1.2 : 1.8}" dy="${o.crop ? 1.6 : 2.4}" result="out1"/>
      <feMerge result="out"><feMergeNode in="out1"/><feMergeNode in="out0"/></feMerge>
      <feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="4" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 .97  0 0 0 0 .92  .26 0 0 0 -.1" result="g"/>
      <feComposite in="g" in2="SourceAlpha" operator="in" result="grain"/>
      <feMerge><feMergeNode in="out"/><feMergeNode in="SourceGraphic"/><feMergeNode in="grain"/></feMerge>
    </filter>
    <filter id="${id}x" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>
    <filter id="${id}y" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>
  </defs>`
  const clL = ln(cl)
  const pants = '#33367a'

  const ground = `<ellipse cx="200" cy="494" rx="80" ry="11" fill="#000" opacity=".35" filter="url(#${id}x)"/>`
  const shoe = (tr, shade) => `<g transform="${tr}">
      <path d="M-24 4 C-26 18 20 22 22 6 C20 -6 -4 -10 -18 -6 C-22 -4 -24 0 -24 4 Z" fill="${shade ? dk('#fbf9ff', 0.12) : '#fbf9ff'}" stroke="#7d78b0" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M-24 8 C-10 16 8 16 22 10" stroke="${ac}" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M-22 12 C-8 20 10 20 22 12" stroke="${shade ? '#c9c4e6' : '#d9d5ef'}" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M0 -6 l6 6 M6 -7 l6 6" stroke="#8e8abd" stroke-width="1.6" stroke-linecap="round"/>
      ${shade ? '' : tap([-16, -2, -10, -6, -2, -8, 4, -7, 3], '#fff')}</g>`
  const legs = `
    ${limb('M182 434 C178 452 170 466 164 478', 22, mix(pants, WARM, 0.08), ln(pants), lt(pants, 0.4))}
    ${limb('M218 434 C230 448 238 458 240 468', 22, dk(pants, 0.25), ln(pants))}
    ${shoe('translate(158 482) rotate(-6)', false)}
    ${shoe('translate(248 476) rotate(16)', true)}`

  const torso = `
    ${p.outfit === 'sweat' ? `<path d="M142 334 C134 300 170 284 200 286 C230 284 266 300 258 334 C240 318 160 318 142 334 Z" fill="${dk(cl, 0.35)}" stroke="${clL}" stroke-width="2.2" stroke-linejoin="round"/>` : ''}
    <path d="M154 322 C150 300 250 300 246 322 C254 354 266 398 262 430 C248 442 226 446 204 442 C186 448 160 444 140 432 C136 400 146 354 154 322 Z" fill="url(#${id}c)" stroke="${clL}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M232 306 C250 316 250 334 252 344 C260 376 266 404 260 430 C250 438 236 442 222 444 C242 400 242 350 232 306 Z" fill="${dk(cl, 0.35)}" opacity=".5"/>
    <path d="M150 430 L150 438 M160 433 L160 441 M170 435 L170 443 M180 436 L180 444 M190 437 L190 445 M200 437 L200 445 M210 437 L210 445 M220 436 L220 444 M230 435 L230 443 M240 433 L240 441 M250 430 L250 438" stroke="${clL}" stroke-width="1.2" opacity=".35"/>
    ${outfitDetails(p, id, clL)}
    ${tap([158, 340, 170, 356, 178, 372, 182, 392, 3.4], dk(cl, 0.45), 0.45)}
    ${tap([246, 346, 236, 368, 226, 382, 214, 392, 3], dk(cl, 0.45), 0.4)}
    ${tap([172, 426, 184, 420, 196, 420, 204, 430, 2.6], dk(cl, 0.45), 0.4)}
    ${tap([150, 344, 154, 330, 164, 322, 180, 318, 5], lt(cl, 0.55), 0.75)}
    ${tap([252, 340, 262, 372, 266, 404, 262, 428, 4], '#cdbdff', 0.5)}
    <ellipse cx="200" cy="314" rx="62" ry="18" fill="${dk(cl, 0.75)}" opacity=".4" filter="url(#${id}x)"/>`

  const arm = (A, left) => {
    const [x0, y0, cx, cy, x1, y1, hx, hy, hr2, kind] = A
    const body = left ? `url(#${id}c)` : dk(cl, 0.15)
    const pts = [x0, y0, cx, cy, x1, y1]
    const sleeve = `
      <path d="${sleevePath(...pts, 34, 22)}" fill="${body}" stroke="${clL}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="${sleevePath(...pts, 34, 22, 0.5, 0.8)}" fill="${dk(cl, 0.3)}" opacity=".35"/>
      ${tap([x0 + (cx - x0) * 0.3, y0 + (cy - y0) * 0.3 - 8, cx - 6, cy - 10, cx + (x1 - cx) * 0.3 - 6, cy + (y1 - cy) * 0.3 - 8, x1 - 8, y1 - 2, 4], lt(cl, 0.55), 0.6)}
      ${p.outfit === 'rayures' ? `<path d="${sleevePath(...pts, 34, 22)}" fill="url(#${id}t)" opacity=".9"/>` : ''}
      <path d="${sleevePath(...pts, 34, 22, 0.86, 1)}" fill="${p.outfit === 'blouson' ? '#f6f4ff' : dk(cl, 0.22)}" stroke="${clL}" stroke-width="2.2" stroke-linejoin="round"/>`
    return { sleeve, hand: hand(hx, hy, hr2, kind, sk) }
  }
  const aL = arm(pose.L, true)
  const aR = arm(pose.R, false)
  const arms = aL.sleeve + aR.sleeve + (pose.front ? '' : aL.hand + aR.hand)

  const cup = (x) => `<ellipse cx="${x}" cy="310" rx="19" ry="22" fill="url(#${id}a)" stroke="${ln(ac)}" stroke-width="2.2"/>
    ${tap([x - 12, 312, x - 12, 300, x - 6, 292, x + 2, 291, 4], '#fff', 0.7)}${tap([x + 14, 306, x + 15, 316, x + 10, 326, x + 2, 330, 3], dk(ac, 0.5), 0.6)}`
  const phones = `
    <path d="M150 312 Q200 352 250 312" stroke="${dk(ac, 0.4)}" stroke-width="11" fill="none" stroke-linecap="round"/>
    <path d="M152 314 Q200 348 248 314" stroke="${lt(ac, 0.3)}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
    ${cup(150)}${cup(250)}`.repeat(p.phones === 'cou' ? 1 : 0)

  const skl = ln(skDk(sk, 0.4))
  const face = `
    <path d="M105 238 C94 236 94 256 108 260" fill="url(#${id}s)" stroke="${skl}" stroke-width="2.2"/>
    <path d="M294 232 C316 222 318 262 290 268" fill="${skDk(sk, 0.12)}" stroke="${skl}" stroke-width="2.2"/>
    ${tap([300, 238, 306, 236, 308, 248, 300, 256, 3], skDk(sk, 0.45), 0.6)}
    <path d="${FACE} Z" fill="url(#${id}s)"/>
    <g clip-path="url(#${id}f)">
      <path d="${FR}" transform="translate(4 13)" fill="${skDk(sk, 0.3)}" opacity=".7"/>
      <ellipse cx="302" cy="250" rx="34" ry="90" fill="${skDk(sk, 0.3)}" opacity=".45" filter="url(#${id}x)"/>
    </g>
    <path d="${FACE}" fill="none" stroke="${skl}" stroke-width="2.2" stroke-linecap="round"/>
    <ellipse cx="138" cy="268" rx="13" ry="8" fill="#ff6f9c" opacity=".45" filter="url(#${id}x)"/>
    <ellipse cx="248" cy="268" rx="19" ry="10" fill="#ff6f9c" opacity=".5" filter="url(#${id}x)"/>
    ${tap([132, 266, 134, 262, 136, 259, 138, 256, 1.8], '#fff', 0.7)}${tap([139, 266, 141, 262, 143, 259, 145, 256, 1.8], '#fff', 0.7)}
    ${tap([240, 266, 243, 262, 245, 259, 247, 256, 2], '#fff', 0.7)}${tap([248, 266, 251, 262, 253, 259, 255, 256, 2], '#fff', 0.7)}
    <g transform="translate(148 236) scale(.86 1) translate(-148 -236)">${eye(148, 236, p, expr === 'clin' ? 'joie' : expr, false, expr === 'timide' ? -5 : 0)}</g>${eye(240, 236, p, expr === 'clin' ? 'rire' : expr, true, expr === 'timide' ? -5 : 0)}${faceExtras(p, skl)}
    ${tap([196, 250, 191, 258, 189, 263, 194, 265, 2.6], skl)}
    <g transform="translate(-9 0)">${mouth(expr, p)}</g>`

  const H = HAIR[p.style]
  const ahoge = H.ahoge
    ? `<path d="M196 104 C200 72 222 58 242 64 C224 70 214 84 212 104 Z" fill="url(#${id}h)" stroke="${ln(hr)}" stroke-width="2.2" stroke-linejoin="round"/>`
    : ''
  const front = `
    ${sideLocks(p, id)}${ahoge}
    <path d="${FR}" fill="${ln(hr)}" stroke="${ln(hr)}" stroke-width="4.4" stroke-linejoin="round"/>
    <g clip-path="url(#${id}r)">
      <path d="${FR}" fill="${dk(hr, 0.3)}"/>
      <path d="${FR}" transform="translate(7 -10)" fill="url(#${id}h)"/>
      <ellipse cx="150" cy="118" rx="70" ry="34" fill="${lt(hr, 0.5)}" opacity=".4" filter="url(#${id}y)"/>
      ${hairDetail(p.style, hr)}
      ${tap([262, 104, 292, 116, 308, 156, 306, 214, 7], '#cdbdff', 0.5)}
    </g>
    ${brows(p, expr)}
    ${headGear(p, id)}`

  const vb = o.crop === 'tete' ? '68 70 248 248' : '14 16 376 490'
  const tilt = `rotate(${pose.tilt} 200 300)`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${o.w || 300}" height="${o.h || 430}">${defs}${ground}<g filter="url(#${id}o)"><g transform="translate(200 494) scale(${p.scale || 1}) translate(-200 -494)"><g transform="${tilt}">${backHair(p, id)}</g>${legs}<g transform="rotate(${pose.tilt * 0.45} 200 440)">${torso}${arms}${phones}</g><g transform="${tilt}">${face}${front}</g><g transform="rotate(${pose.tilt * 0.45} 200 440)">${pose.front ? aL.hand + aR.hand : ''}</g></g></g></svg>`
}

  window.chibiDraw = (who, o = {}) => draw(PEOPLE[who], { w: '100%', h: '100%', ...o })
  document.querySelectorAll('[data-chibi]').forEach((el) => {
    const o = JSON.parse(el.getAttribute('data-chibi') || '{}')
    el.innerHTML = window.chibiDraw(o.who || 'lea', o)
  })
})()
