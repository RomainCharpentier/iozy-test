// Recoloration par zones qui garde l'ombrage de l'artiste : chaque pixel garde sa place dans
// la rampe de valeurs de sa zone. Port de docs/avatar-chibi/prototype/src/recolor.js.
// Travaille sur des tableaux RGBA bruts (ImageData), sans DOM.

const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))
const gam = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)
const LIN = new Float32Array(256).map((_, i) => lin(i / 255))

type Vec3 = [number, number, number]

export function rgbToLab(r: number, g: number, b: number, out: Vec3 = [0, 0, 0]): Vec3 {
  const R = LIN[r]
  const G = LIN[g]
  const B = LIN[b]
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
  out[0] = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  out[1] = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  out[2] = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return out
}

export function labToRgb(L: number, a: number, b: number, out: Vec3 = [0, 0, 0]): Vec3 {
  const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3)
  const m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3)
  const s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3)
  const R = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
  const G = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
  const B = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  out[0] = Math.round(255 * gam(Math.min(1, Math.max(0, R))))
  out[1] = Math.round(255 * gam(Math.min(1, Math.max(0, G))))
  out[2] = Math.round(255 * gam(Math.min(1, Math.max(0, B))))
  return out
}

function hexToLch(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  const o = rgbToLab((n >> 16) & 255, (n >> 8) & 255, n & 255)
  return { L: o[0], C: Math.hypot(o[1], o[2]), h: Math.atan2(o[2], o[1]) }
}

export interface ZoneTransform {
  Ls: number
  Lt: number
  dh: number
  cRatio: number
  tC: number
  th: number
  neutralSource: boolean
  inkProtect: number
}

/**
 * Passe de la couleur peinte par l'artiste (source) à celle choisie (cible). Luminance : une
 * fonction par morceaux qui garde le noir au noir et le blanc au blanc et déplace le ton moyen de
 * la zone, donc trait, ombres et reflets gardent leur ordre. Chroma : mise à l'échelle. Teinte : rotation.
 */
export function zoneTransform(
  sourceHex: string,
  targetHex: string,
  opts: { keepValue?: number; inkProtect?: number } = {}
): ZoneTransform {
  const s = hexToLch(sourceHex)
  const t = hexToLch(targetHex)
  const keep = opts.keepValue ?? 0 // 0 = suit la valeur cible, 1 = garde celle de l'artiste
  const Lt = t.L * (1 - keep) + s.L * keep
  return {
    Ls: s.L,
    Lt,
    dh: t.h - s.h,
    cRatio: s.C > 0.025 ? t.C / s.C : 0,
    tC: t.C,
    th: t.h,
    neutralSource: s.C <= 0.025,
    inkProtect: opts.inkProtect ?? 0.16,
  }
}

/** Une zone : son masque (texture RGBA), le canal qui la porte (0, 1, 2) et sa transformation. */
export interface Zone {
  mask: Uint8ClampedArray
  channel: number
  t: ZoneTransform
}

/**
 * Écrit dans `out` l'image `pixels` recolorée. Chaque zone est calculée depuis le pixel d'origine
 * puis mélangée selon son poids : les bords doux entre deux zones restent justes.
 */
export function recolor(pixels: Uint8ClampedArray, zones: Zone[], out: Uint8ClampedArray) {
  const lab: Vec3 = [0, 0, 0]
  const rgb: Vec3 = [0, 0, 0]
  out.set(pixels)
  for (let p = 0; p < pixels.length; p += 4) {
    if (pixels[p + 3] === 0) continue
    const r = pixels[p]
    const g = pixels[p + 1]
    const b = pixels[p + 2]
    let sumW = 0
    let dr = 0
    let dg = 0
    let db = 0
    let labDone = false
    let L = 0
    let C = 0
    let h = 0
    for (const z of zones) {
      const m = z.mask[p + z.channel]
      if (m === 0) continue
      const w = m / 255
      if (!labDone) {
        rgbToLab(r, g, b, lab)
        L = lab[0]
        C = Math.hypot(lab[1], lab[2])
        h = Math.atan2(lab[2], lab[1])
        labDone = true
      }
      const t = z.t
      // le trait presque noir garde sa valeur quelle que soit la cible
      const ink =
        t.inkProtect > 0
          ? Math.min(1, Math.max(0, (L - t.inkProtect * 0.5) / (t.inkProtect * 0.5)))
          : 1
      let L2 = L <= t.Ls ? (L * t.Lt) / t.Ls : 1 - ((1 - L) * (1 - t.Lt)) / (1 - t.Ls)
      L2 = L + (L2 - L) * ink
      let C2: number
      let h2: number
      if (t.neutralSource) {
        C2 = t.tC * Math.min(1.4, L2 / Math.max(0.05, t.Lt))
        h2 = t.th
      } else {
        C2 = Math.min(0.37, C * t.cRatio)
        h2 = h + t.dh
      }
      labToRgb(L2, C2 * Math.cos(h2), C2 * Math.sin(h2), rgb)
      dr += (rgb[0] - r) * w
      dg += (rgb[1] - g) * w
      db += (rgb[2] - b) * w
      sumW += w
    }
    if (sumW === 0) continue
    const k = sumW > 1 ? 1 / sumW : 1
    out[p] = r + dr * k
    out[p + 1] = g + dg * k
    out[p + 2] = b + db * k
  }
  return out
}
