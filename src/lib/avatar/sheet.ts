// Découpe d'une planche de skin dans le navigateur (atelier des skins) : le portage de
// tools/avatars/split_sheet.py (trois figures côte à côte sur un gris uni → une image 1024 × 1536
// par pose, pieds sur la même ligne) et de make_masks.py (détourage, zones de couleur par
// graine la plus proche en OKLab, trait hors zone). Calculs purs sur des pixels RGBA :
// le redimensionnement et l'encodage sont dans `sheetCanvas.ts`.

export interface Img {
  width: number
  height: number
  data: Uint8ClampedArray<ArrayBuffer>
}

export interface Figure {
  x0: number
  y0: number
  x1: number
  y1: number
  feetX: number
}

export type Rgb = [number, number, number]

export const FRAME_W = 1024
export const FRAME_H = 1536
export const GROUND_Y = 1490
const GREY = 128
// distance au gris de la planche : en dessous = fond, au-dessus = figure (split_sheet.py)
const LOW = 8
const HIGH = 28
// détourage sur le gris du cadre (make_masks.py)
const CUT_LOW = 4
const CUT_HIGH = 28
/** un morceau détaché plus petit que cette part de la figure (un bout de la pose voisine, une poussière) part */
export const FRAGMENT_SHARE = 0.01
// clarté OKLab : en dessous = trait, au-dessus = aplat peint
const INK_L: [number, number] = [0.27, 0.31]
const L_WEIGHT = 0.5

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (x: number, a: number, b: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const dist = (d: Uint8ClampedArray, i: number, bg: Rgb) =>
  Math.max(Math.abs(d[i] - bg[0]), Math.abs(d[i + 1] - bg[1]), Math.abs(d[i + 2] - bg[2]))

function median(hist: Uint32Array, count: number) {
  let seen = 0
  for (let v = 0; v < 256; v++) {
    seen += hist[v]
    if (seen * 2 >= count) return v
  }
  return 0
}

/** La couleur du fond (médiane des 8 premières et 8 dernières lignes) et les trois figures */
export function findFigures(img: Img): { bg: Rgb; figures: Figure[] } {
  const { width: w, height: h, data } = img
  const hists = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)]
  let n = 0
  for (let y = 0; y < h; y++) {
    if (y >= 8 && y < h - 8) continue
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      for (let c = 0; c < 3; c++) hists[c][data[i + c]]++
      n++
    }
  }
  const bg = hists.map((hist) => median(hist, n)) as Rgb
  const mask = new Uint8Array(w * h)
  const cols = new Uint32Array(w)
  for (let p = 0; p < w * h; p++) {
    if (dist(data, p * 4, bg) > HIGH) {
      mask[p] = 1
      cols[p % w]++
    }
  }
  // la colonne la plus vide près de chaque tiers
  const cuts = [0]
  for (const third of [w / 3, (2 * w) / 3]) {
    const lo = Math.floor(third - w / 10)
    const hi = Math.floor(third + w / 10)
    let best = lo
    for (let x = lo; x < hi; x++) if (cols[x] < cols[best]) best = x
    cuts.push(best)
  }
  cuts.push(w)
  const figures: Figure[] = []
  for (let k = 0; k < 3; k++) {
    const [x0, x1] = [cuts[k], cuts[k + 1]]
    const rowCount = new Uint32Array(h)
    const colCount = new Uint32Array(x1 - x0)
    for (let y = 0; y < h; y++)
      for (let x = x0; x < x1; x++)
        if (mask[y * w + x]) {
          rowCount[y]++
          colCount[x - x0]++
        }
    const ys = [...rowCount.keys()].filter((y) => rowCount[y] > 2)
    const xs = [...colCount.keys()].filter((x) => colCount[x] > 2)
    if (!ys.length || !xs.length)
      throw new Error(
        `Pas de personnage dans le ${['premier', 'deuxième', 'troisième'][k]} tiers de l’image.`
      )
    const top = ys[0]
    const bottom = ys[ys.length - 1]
    // le milieu des pieds : les colonnes peintes des dernières lignes
    const band = Math.max(4, Math.floor((bottom - top) / 25))
    let sum = 0
    let count = 0
    // les colonnes peintes des dernières lignes (split_sheet.py : feet.any(axis=0))
    for (let x = x0; x < x1; x++) {
      for (let y = bottom - band; y <= bottom; y++) {
        if (mask[y * w + x]) {
          sum += x - x0
          count++
          break
        }
      }
    }
    figures.push({
      x0: x0 + xs[0],
      y0: top,
      x1: x0 + xs[xs.length - 1] + 1,
      y1: bottom + 1,
      feetX: x0 + sum / count,
    })
  }
  return { bg, figures }
}

/** Où se pose une figure dans le cadre 1024 × 1536 à l'échelle `scale` (pieds au centre, sur le sol) */
export function placement(f: Figure, scale: number) {
  const width = Math.round((f.x1 - f.x0) * scale)
  const height = Math.round((f.y1 - f.y0) * scale)
  const left = Math.round(FRAME_W / 2 - (f.feetX - f.x0) * scale)
  const top = Math.round(GROUND_Y - (f.y1 - f.y0) * scale)
  const fits = left >= 0 && top >= 0 && left + width <= FRAME_W
  return { left, top, width, height, fits }
}

/** La figure redimensionnée (`crop`) posée sur le gris du cadre, son fond fondu dans le gris */
export function composeFrame(crop: Img, bg: Rgb, left: number, top: number): Img {
  const data = new Uint8ClampedArray(FRAME_W * FRAME_H * 4).fill(GREY)
  for (let i = 3; i < data.length; i += 4) data[i] = 255
  for (let y = 0; y < crop.height; y++) {
    const ty = top + y
    if (ty < 0 || ty >= FRAME_H) continue
    for (let x = 0; x < crop.width; x++) {
      const tx = left + x
      if (tx < 0 || tx >= FRAME_W) continue
      const i = (y * crop.width + x) * 4
      const a = clamp01((dist(crop.data, i, bg) - LOW) / (HIGH - LOW))
      const o = (ty * FRAME_W + tx) * 4
      for (let c = 0; c < 3; c++) data[o + c] = crop.data[i + c] * a + GREY * (1 - a)
    }
  }
  return { width: FRAME_W, height: FRAME_H, data }
}

/** Le détourage : le gris devient transparent, les bords nettoyés du gris (make_masks.cut_out) */
export function cutOut(frame: Img): { cut: Img; alpha: Float32Array } {
  const n = frame.width * frame.height
  const alpha = new Float32Array(n)
  const out = new Uint8ClampedArray(n * 4)
  const grey: Rgb = [GREY, GREY, GREY]
  for (let p = 0; p < n; p++) {
    const i = p * 4
    const al = smooth(dist(frame.data, i, grey), CUT_LOW, CUT_HIGH)
    alpha[p] = al
    const a = Math.min(1, Math.max(0.05, al))
    for (let c = 0; c < 3; c++) {
      const v = frame.data[i + c]
      out[i + c] = al > 0 && al < 1 ? (v - (1 - a) * GREY) / a : v
    }
    out[i + 3] = Math.round(al * 255)
  }
  for (const p of fragments(alpha, frame.width, frame.height)) {
    alpha[p] = 0
    out.set(frame.data.subarray(p * 4, p * 4 + 3), p * 4)
    out[p * 4 + 3] = 0
  }
  return { cut: { width: frame.width, height: frame.height, data: out }, alpha }
}

/**
 * Les pixels des morceaux détachés (4-connexité, alpha > 0) plus petits que `FRAGMENT_SHARE` du plus
 * grand : ce que `drop_fragments` de `tools/avatars/make_masks.py` efface.
 */
export function fragments(alpha: Float32Array, width: number, height: number): number[] {
  const label = new Int32Array(alpha.length)
  const sizes = [0]
  const stack: number[] = []
  for (let start = 0; start < alpha.length; start++) {
    if (alpha[start] <= 0 || label[start]) continue
    const id = sizes.length
    let size = 0
    label[start] = id
    stack.push(start)
    while (stack.length) {
      const p = stack.pop()!
      size++
      const x = p % width
      for (const q of [
        x > 0 ? p - 1 : -1,
        x < width - 1 ? p + 1 : -1,
        p >= width ? p - width : -1,
        p + width < width * height ? p + width : -1,
      ]) {
        if (q >= 0 && alpha[q] > 0 && !label[q]) {
          label[q] = id
          stack.push(q)
        }
      }
    }
    sizes.push(size)
  }
  const keep = Math.max(...sizes) * FRAGMENT_SHARE
  const dropped: number[] = []
  for (let p = 0; p < label.length; p++) if (label[p] && sizes[label[p]] < keep) dropped.push(p)
  return dropped
}

// sRGB → linéaire, une table pour les 256 valeurs
const LINEAR = Float32Array.from({ length: 256 }, (_, v) => {
  const c = v / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
})

export function oklab(r: number, g: number, b: number): Rgb {
  const [lr, lg, lb] = [LINEAR[r], LINEAR[g], LINEAR[b]]
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

export const hexToRgb = (hex: string): Rgb =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb
const toHex = (rgb: number[]) =>
  `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`

/**
 * Les zones de couleur : chaque pixel peint va à la zone de la graine la plus proche en OKLab
 * (la clarté compte pour moitié : une ombre reste dans sa zone), le trait sombre dans aucune.
 * Renvoie un masque (0..1) par zone, dans l'ordre de `zones`.
 */
export function classify(
  cut: Img,
  alpha: Float32Array,
  zones: [string, string[]][]
): Float32Array[] {
  const seeds: { zone: number; lab: Rgb }[] = []
  zones.forEach(([, hexes], zone) =>
    hexes.forEach((hex) => {
      const [L, a, b] = oklab(...hexToRgb(hex))
      seeds.push({ zone, lab: [L * L_WEIGHT, a, b] })
    })
  )
  const n = cut.width * cut.height
  const masks = zones.map(() => new Float32Array(n))
  for (let p = 0; p < n; p++) {
    if (alpha[p] <= 0.5) continue
    const i = p * 4
    const [L, a, b] = oklab(cut.data[i], cut.data[i + 1], cut.data[i + 2])
    const paint = smooth(L, INK_L[0], INK_L[1])
    if (!paint) continue
    let best = 0
    let bestD = Infinity
    for (let s = 0; s < seeds.length; s++) {
      const q = seeds[s].lab
      const d = (L * L_WEIGHT - q[0]) ** 2 + (a - q[1]) ** 2 + (b - q[2]) ** 2
      if (d < bestD) {
        bestD = d
        best = seeds[s].zone
      }
    }
    masks[best][p] = paint
  }
  return masks
}

/** Trois masques dans les canaux R, G, B d'une image opaque (une texture de zones) */
export function packMasks(masks: Float32Array[], width: number, height: number): Img {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let p = 0; p < width * height; p++) {
    for (let c = 0; c < 3; c++) data[p * 4 + c] = masks[c] ? Math.round(masks[c][p] * 255) : 0
    data[p * 4 + 3] = 255
  }
  return { width, height, data }
}

/** Les zones du manifeste : canal du masque et couleur peinte (médiane des pixels francs de la zone) */
export function deriveZones(
  cut: Img,
  masks: Float32Array[],
  ids: string[],
  keepValue: Record<string, number>
) {
  const out: Record<string, { map: string; source: string; keepValue: number }> = {}
  ids.forEach((id, z) => {
    const hists = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)]
    let n = 0
    for (let p = 0; p < masks[z].length; p++) {
      if (masks[z][p] <= 0.9) continue
      for (let c = 0; c < 3; c++) hists[c][cut.data[p * 4 + c]]++
      n++
    }
    const source = n ? toHex(hists.map((h) => median(h, n))) : '#808080'
    out[id] = {
      map: `${Math.floor(z / 3)}.${'rgb'[z % 3]}`,
      source,
      keepValue: keepValue[id] ?? 0.4,
    }
  })
  return out
}

/**
 * Le carré de la tête, dans le cadre 1024 : le haut 42 % de la figure, centré entre les 10e et
 * 90e centiles de ses colonnes (une main levée le bouge à peine) — export_web.head_box.
 */
export function headBox(alpha: Float32Array, width: number): [number, number, number, number] {
  const height = alpha.length / width
  const solid = (p: number) => alpha[p] > 128 / 255
  let top = 0
  for (; top < height; top++) {
    let c = 0
    for (let x = 0; x < width; x++) if (solid(top * width + x)) c++
    if (c > 3) break
  }
  let side = 0.42 * (GROUND_Y - top)
  const cols = new Float64Array(width)
  for (let y = top; y < Math.min(height, Math.floor(top + side)); y++)
    for (let x = 0; x < width; x++) if (solid(y * width + x)) cols[x]++
  for (let x = 1; x < width; x++) cols[x] += cols[x - 1]
  const total = cols[width - 1]
  const at = (v: number) => cols.findIndex((c) => c >= v)
  const cx = (at(total * 0.1) + at(total * 0.9)) / 2
  side *= 1.06
  return [cx - side / 2, top - 0.04 * side, side, side]
}

/** La hauteur de la figure d'une image détourée (lignes avec plus de deux pixels opaques) */
export function figureHeight(img: Img) {
  let first = -1
  let last = -1
  for (let y = 0; y < img.height; y++) {
    let c = 0
    for (let x = 0; x < img.width; x++) if (img.data[(y * img.width + x) * 4 + 3] > 128) c++
    if (c > 2) {
      if (first < 0) first = y
      last = y
    }
  }
  return first < 0 ? 0 : last - first + 1
}
