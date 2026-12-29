// Contrat des manifestes d'avatar chibi (schéma iozytest.avatar/4, voir
// docs/avatar-chibi/specification) et résolution d'un « look » de joueur. Données pures.

import type { Eyes } from '@/lib/avatar/glasses'

export const POSES = ['neutral', 'happy', 'sad'] as const
export type Pose = (typeof POSES)[number]

type Hex = string
type Rect = [number, number, number, number]

export interface AvatarZone {
  /** `<index de texture>.<r|g|b>` */
  map: string
  source: Hex
  keepValue: number
}

/** Le fini que le moteur pose par-dessus les couleurs : lueur (rares), reflet or ou platine */
export type PaletteFinish = 'glow' | 'gold' | 'platinum'

export interface AvatarPalette {
  id: string
  name: { fr: string }
  values: Record<string, Hex>
  finish?: PaletteFinish
  /** Un skin : la palette met aussi des lunettes (`lib/avatar/glasses`), propres à ce personnage */
  accessory?: string
  /** Un skin : la palette prend une autre tenue, repeinte (`outfits` du manifeste) */
  outfit?: string
}

export interface AvatarOutfit {
  id: string
  name: { fr: string }
  frames: Partial<Record<Pose, { base: string; zones: string[] }>>
  palettes: AvatarPalette[]
  /** Une tenue repeinte (skin) : ses couleurs peintes, son cadrage et ses yeux, s'ils diffèrent */
  zones?: Record<string, AvatarZone>
  framing?: Record<string, Rect>
  eyes?: Partial<Record<Pose, Eyes>>
}

export interface AvatarManifest {
  schema: 'iozytest.avatar/4'
  id: string
  version: string
  status: string
  meta: { name: { fr: string }; universe: string }
  rendering: {
    canvas: { width: number; height: number }
    framing: Record<string, Rect>
    /** `eyes` : les deux yeux par pose, où se posent les lunettes (`lib/avatar/glasses`) */
    anchor: { feet: [number, number]; eyes?: Partial<Record<Pose, Eyes>> }
  }
  zones: Record<string, AvatarZone>
  identity: Record<string, never>
  outfits: AvatarOutfit[]
  poses: { required: Pose[]; fallback: Partial<Record<Pose, Pose>> }
}

/**
 * Ce qu'un joueur choisit. Tout est facultatif sauf l'avatar : le manifeste fournit le reste.
 * Pas de teint : la peau est celle dessinée pour l'avatar (décision du 2026-12-07).
 */
export interface AvatarLook {
  avatar: string
  outfit?: string
  palette?: string
  /** Les couleurs d'une autre palette posées sur celle-ci (un skin garde sa tenue) */
  chroma?: string
}

/**
 * Tenue, palette et couleur de chaque zone pour un look. Tolérant : une tenue ou une palette
 * inconnue (retirée du catalogue, client en retard) retombe sur la première. Chaque zone a sa
 * couleur peinte, que la palette remplace.
 */
export function resolveLook(m: AvatarManifest, look: AvatarLook) {
  // Les palettes (skins compris) sont listées sur la première tenue ; un skin repeint en prend une autre
  const listed = m.outfits[0].palettes
  const palette = listed.find((p) => p.id === look.palette) ?? listed[0]
  const chroma = listed.find((p) => p.id === look.chroma)
  const outfit = m.outfits.find((o) => o.id === (palette?.outfit ?? look.outfit)) ?? m.outfits[0]
  const zones = outfit.zones ?? m.zones
  const colors: Record<string, Hex> = {}
  for (const [id, z] of Object.entries(zones)) colors[id] = z.source
  for (const [id, hex] of Object.entries({ ...palette?.values, ...chroma?.values }))
    if (id in colors) colors[id] = hex
  const finish = chroma?.finish ?? palette?.finish ?? null
  return { outfit, palette, colors, zones, finish }
}

/** La pose dessinée la plus proche : suit les replis du manifeste, sinon la première pose. */
export function resolvePose(m: AvatarManifest, outfit: AvatarOutfit, pose: Pose): Pose {
  const seen = new Set<Pose>()
  let p: Pose | undefined = pose
  while (p && !outfit.frames[p] && !seen.has(p)) {
    seen.add(p)
    p = m.poses.fallback[p]
  }
  return p && outfit.frames[p] ? p : (Object.keys(outfit.frames)[0] as Pose)
}

/** `0.g` → texture 0, canal 1 */
export function parseMap(map: string) {
  const [index, channel] = map.split('.')
  return { texture: Number(index), channel: 'rgb'.indexOf(channel) }
}
