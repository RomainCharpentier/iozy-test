// Chargement des manifestes et cuisson des avatars : une image recolorée par
// (avatar, tenue, pose, couleurs), gardée en cache et partagée par toutes les vues.
import {
  parseMap,
  resolveLook,
  resolvePose,
  type AvatarLook,
  type AvatarManifest,
  type Pose,
} from '@/lib/avatar/manifest'
import { drawGlasses, isGlasses, type Eyes } from '@/lib/avatar/glasses'
import { recolor, zoneTransform, type Zone } from '@/lib/avatar/recolor'
import { forgetCustomSkins, loadCustomSkins, mergeCustomSkins } from '@/lib/avatar/customSkins'

const ROOT = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/avatars`

export interface CatalogueEntry {
  id: string
  version: string
  path: string
  status: string
}

const json = <T>(url: string): Promise<T> =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error(`Avatar introuvable : ${url} (${r.status})`)
    return r.json() as Promise<T>
  })

let catalogue: Promise<CatalogueEntry[]> | null = null
export function loadCatalogue() {
  catalogue ??= json<{ avatars: CatalogueEntry[] }>(`${ROOT}/catalogue.json`).then((c) => c.avatars)
  return catalogue
}

/** L'adresse d'une image du manifeste : un skin de l'atelier en donne une complète, le reste est relatif */
export const frameUrl = (avatar: string, f: string) =>
  /^(https?:)?\/\//.test(f) || f.startsWith('/') ? f : `${ROOT}/${avatar}/${f}`

const manifests = new Map<string, Promise<AvatarManifest>>()
export function loadManifest(id: string) {
  let m = manifests.get(id)
  if (!m) {
    // les skins de l'atelier s'y ajoutent (serveur muet : le manifeste seul)
    m = Promise.all([json<AvatarManifest>(`${ROOT}/${id}/manifest.json`), loadCustomSkins()]).then(
      ([manifest, skins]) => mergeCustomSkins(manifest, skins)
    )
    m.catch(() => manifests.delete(id))
    manifests.set(id, m)
  }
  return m
}

/** Après un passage à l'atelier : skins et manifestes se relisent (les cuissons gardent leur clé) */
export function reloadCustomSkins() {
  forgetCustomSkins()
  manifests.clear()
}

const pixels = new Map<string, Promise<ImageData>>()
/** Les pixels bruts d'une texture : sans gestion de couleur ni prémultiplication, sinon les masques bougent. */
function loadPixels(url: string) {
  let p = pixels.get(url)
  if (!p) {
    p = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`Texture introuvable : ${url}`)
        return r.blob()
      })
      .then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))
      .then((bmp) => {
        const c = new OffscreenCanvas(bmp.width, bmp.height)
        const ctx = c.getContext('2d', { willReadFrequently: true })!
        ctx.drawImage(bmp, 0, 0)
        bmp.close()
        return ctx.getImageData(0, 0, c.width, c.height)
      })
    p.catch(() => pixels.delete(url))
    pixels.set(url, p)
  }
  return p
}

export const bakeStats = { bakes: 0, totalMs: 0, lastMs: 0 }

// shortcut: cuisson sur le fil principal (6 à 45 ms par image 512) et cache sans limite ;
// passer à un Worker et à un cache LRU si un salon public de 12 change souvent de palettes.
const baked = new Map<string, Promise<ImageBitmap>>()

/**
 * L'image d'un joueur pour une pose (la pose dessinée la plus proche, aux couleurs de son look)
 * et le cadrage de l'avatar (`full`, `head` : [x, y, largeur, hauteur] dans l'image).
 */
export async function bakeAvatar(look: AvatarLook, pose: Pose) {
  const m = await loadManifest(look.avatar)
  const { outfit, palette, colors, zones, finish } = resolveLook(m, look)
  const drawn = resolvePose(m, outfit, pose)
  const eyes = (outfit.eyes ?? m.rendering.anchor.eyes)?.[drawn]
  // un skin porte ses lunettes : elles viennent de la palette, pas d'une case à part
  const glasses = isGlasses(palette?.accessory) && eyes ? { id: palette.accessory, eyes } : null
  const key = `${m.id}@${m.version}/${outfit.id}/${drawn}|${Object.values(colors).join(',')}|${glasses?.id ?? ''}`
  let p = baked.get(key)
  if (!p) {
    p = bake(m, outfit.frames[drawn]!, zones, colors, glasses)
    p.catch(() => baked.delete(key))
    baked.set(key, p)
  }
  const shiny = finish === 'gold' || finish === 'platinum'
  return {
    image: await p,
    shine: shiny ? await shineOf(m, outfit.id, drawn, outfit.frames[drawn]!, zones) : null,
    framing: outfit.framing ?? m.rendering.framing,
    // le fini et ses couleurs : la lueur prend la dominante, le reflet la lumière
    finish,
    glow: colors.dominant ?? null,
    light: colors.light ?? null,
  }
}

const shines = new Map<string, Promise<ImageBitmap>>()
/** Où passe le reflet d'un fini or ou platine : la dominante et l'accent, jamais le visage ni l'encre */
function shineOf(
  m: AvatarManifest,
  outfit: string,
  pose: Pose,
  frame: { base: string; zones: string[] },
  zoneSpecs: AvatarManifest['zones']
) {
  const key = `${m.id}@${m.version}/${outfit}/${pose}`
  let p = shines.get(key)
  if (!p) {
    p = Promise.all([frame.base, ...frame.zones].map((f) => loadPixels(frameUrl(m.id, f)))).then(
      ([base, ...masks]) => {
        const out = new ImageData(base.width, base.height)
        for (const id of ['dominant', 'accent']) {
          if (!zoneSpecs[id]) continue
          const { texture, channel } = parseMap(zoneSpecs[id].map)
          const mask = masks[texture]?.data
          if (!mask) continue
          for (let i = 0; i < out.data.length; i += 4)
            out.data[i + 3] += (mask[i + channel] * base.data[i + 3]) / 255
        }
        return createImageBitmap(out)
      }
    )
    p.catch(() => shines.delete(key))
    shines.set(key, p)
  }
  return p
}

async function bake(
  m: AvatarManifest,
  frame: { base: string; zones: string[] },
  zoneSpecs: AvatarManifest['zones'],
  colors: Record<string, string>,
  glasses: { id: string; eyes: Eyes } | null
) {
  // Une zone inchangée n'a rien à calculer, ni son masque à charger (plus lourd que le dessin)
  const changed = Object.entries(zoneSpecs)
    .filter(([id, z]) => colors[id].toLowerCase() !== z.source.toLowerCase())
    .map(([id, z]) => ({ id, z, ...parseMap(z.map) }))
  const [base, ...masks] = await Promise.all([
    loadPixels(frameUrl(m.id, frame.base)),
    ...frame.zones.map((f, i) =>
      changed.some(({ texture }) => texture === i) ? loadPixels(frameUrl(m.id, f)) : null
    ),
  ])
  const start = performance.now()
  const zones: Zone[] = []
  for (const { id, z, texture, channel } of changed) {
    const mask = masks[texture]
    if (!mask) continue
    zones.push({
      mask: mask.data,
      channel,
      t: zoneTransform(z.source, colors[id], { keepValue: z.keepValue }),
    })
  }
  const out = new ImageData(base.width, base.height)
  recolor(base.data, zones, out.data)
  let bitmap: ImageBitmap
  if (glasses) {
    // les lunettes sont cuites dans l'image : cadrages, mouvements et finis les suivent
    const canvas = new OffscreenCanvas(out.width, out.height)
    const ctx = canvas.getContext('2d')!
    ctx.putImageData(out, 0, 0)
    drawGlasses(ctx, glasses.id, glasses.eyes, colors)
    bitmap = await createImageBitmap(canvas)
  } else {
    bitmap = await createImageBitmap(out)
  }
  bakeStats.bakes++
  bakeStats.lastMs = performance.now() - start
  bakeStats.totalMs += bakeStats.lastMs
  return bitmap
}
