// La découpe d'une planche dans le navigateur (atelier des skins) : le travail de
// split_sheet.py + make_masks.py + export_web.py, avec les calculs purs de `sheet.ts` et un
// canvas pour décoder, redimensionner et encoder. Le serveur ne reçoit que les images finales.
import type { AvatarManifest, AvatarZone, Pose } from '@/lib/avatar/manifest'
import { POSES } from '@/lib/avatar/manifest'
import {
  classify,
  composeFrame,
  cutOut,
  deriveZones,
  figureHeight,
  findFigures,
  headBox,
  packMasks,
  placement,
  type Img,
} from '@/lib/avatar/sheet'

const OUT_W = 512
const OUT_H = 768

function canvasOf(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

/** Les pixels bruts d'une image (fichier collé, adresse) : sans gestion de couleur */
export async function decodePixels(source: Blob | string): Promise<Img> {
  const blob = typeof source === 'string' ? await (await fetch(source)).blob() : source
  const bmp = await createImageBitmap(blob, {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  })
  const c = canvasOf(bmp.width, bmp.height)
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(bmp, 0, 0)
  bmp.close()
  const { data } = ctx.getImageData(0, 0, c.width, c.height)
  return { width: c.width, height: c.height, data }
}

/** Une partie d'image redimensionnée (lissage « high » du navigateur, proche du Lanczos de Pillow) */
function resize(
  img: Img,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  w: number,
  h: number
): Img {
  const src = canvasOf(img.width, img.height)
  src.getContext('2d')!.putImageData(new ImageData(img.data, img.width, img.height), 0, 0)
  const c = canvasOf(Math.max(1, w), Math.max(1, h))
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height)
  return { width: c.width, height: c.height, data: ctx.getImageData(0, 0, c.width, c.height).data }
}

/** Une image en data URL : WebP (q 0,88) si le navigateur sait l'écrire, sinon PNG (Safari) */
export function encode(img: Img, type: 'webp' | 'png'): string {
  const c = canvasOf(img.width, img.height)
  c.getContext('2d')!.putImageData(new ImageData(img.data, img.width, img.height), 0, 0)
  if (type === 'webp') {
    const url = c.toDataURL('image/webp', 0.88)
    if (url.startsWith('data:image/webp')) return url
  }
  return c.toDataURL('image/png')
}

/** La planche d'origine à joindre au prompt : les trois poses dessinées côte à côte sur le gris */
export async function originalSheet(
  m: AvatarManifest,
  frameUrl: (f: string) => string,
  outfitId = m.outfits[0].id
) {
  const c = canvasOf(1536, 1024)
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, c.width, c.height)
  const frames = (m.outfits.find((o) => o.id === outfitId) ?? m.outfits[0]).frames
  for (const [i, pose] of POSES.entries()) {
    const f = frames[pose]
    if (!f) continue
    const bmp = await createImageBitmap(await (await fetch(frameUrl(f.base))).blob())
    ctx.drawImage(bmp, i * 512, 1024 - OUT_H - 20)
    bmp.close()
  }
  return new Promise<Blob>((resolve, reject) =>
    c.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Planche impossible à créer.'))),
      'image/png'
    )
  )
}

/** La hauteur du personnage dans sa pose neutre d'origine, en pixels du cadre 1024 × 1536 */
export async function baseFigureHeight(neutralUrl: string) {
  return figureHeight(await decodePixels(neutralUrl)) * (1536 / OUT_H)
}

export interface CutSkin {
  /** data URL par clé de fichier : `neutral`, `neutral-zones-a`… */
  files: Record<string, string>
  /** les poses détourées, pour l'aperçu */
  previews: Record<Pose, string>
  zones: Record<string, AvatarZone>
  head: [number, number, number, number]
  /** une figure sort du cadre à cette taille */
  overflow: boolean
}

/**
 * Découpe une planche : trois figures, chacune posée dans le cadre (pieds au centre, sur le sol),
 * à la taille `baseHeight × size` pour la figure neutre (même facteur pour les trois), puis
 * détourée, ses zones de couleur trouvées par les graines du personnage (`zones` du manifeste).
 */
export function cutSheet(
  sheet: Img,
  baseHeight: number,
  size: number,
  zoneSpecs: Record<string, AvatarZone & { seeds?: string[] }>
): CutSkin {
  const { bg, figures } = findFigures(sheet)
  const n = figures[0]
  const scale = (baseHeight * size) / (n.y1 - n.y0)
  const ids = Object.keys(zoneSpecs).slice(0, 6)
  const seeds = ids.map(
    (id) => [id, zoneSpecs[id].seeds ?? [zoneSpecs[id].source]] as [string, string[]]
  )
  const keepValue = Object.fromEntries(ids.map((id) => [id, zoneSpecs[id].keepValue]))
  const files: Record<string, string> = {}
  const previews = {} as Record<Pose, string>
  let zones: CutSkin['zones'] = {}
  let head: CutSkin['head'] = [0, 0, OUT_W, OUT_W]
  let overflow = false
  POSES.forEach((pose, i) => {
    const f = figures[i]
    const at = placement(f, scale)
    overflow ||= !at.fits
    const crop = resize(sheet, f.x0, f.y0, f.x1 - f.x0, f.y1 - f.y0, at.width, at.height)
    const frame = composeFrame(crop, bg, at.left, at.top)
    const { cut, alpha } = cutOut(frame)
    const masks = classify(cut, alpha, seeds)
    if (pose === 'neutral') {
      zones = deriveZones(cut, masks, ids, keepValue)
      head = headBox(alpha, cut.width).map((v) => Math.round(v / 2)) as CutSkin['head']
    }
    const small = resize(cut, 0, 0, cut.width, cut.height, OUT_W, OUT_H)
    files[pose] = previews[pose] = encode(small, 'webp')
    for (const [k, part] of ['a', 'b'].entries()) {
      const group = masks.slice(k * 3, k * 3 + 3)
      if (!group.length) continue
      const packed = packMasks(group, cut.width, cut.height)
      files[`${pose}-zones-${part}`] = encode(
        resize(packed, 0, 0, cut.width, cut.height, OUT_W, OUT_H),
        'png'
      )
    }
  })
  return { files, previews, zones, head, overflow }
}
