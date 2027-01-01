// Les skins faits dans l'atelier (`/atelier-skins`, server/domain/customSkins.js) : le serveur
// garde leurs images et en publie la liste ; le client les verse dans le manifeste du personnage
// (une tenue de plus ou à la place, un chroma, sa palette avant Platine) avant toute cuisson.
import { API_BASE_URL } from '@/api/client'
import type {
  AvatarManifest,
  AvatarOutfit,
  AvatarPalette,
  AvatarZone,
  Pose,
} from '@/lib/avatar/manifest'
import { POSES } from '@/lib/avatar/manifest'

export interface CustomSkin {
  avatar: string
  outfit: string
  /** Une tenue de plus, celle du jeu redessinée, ou d'autres couleurs sur une tenue */
  kind: 'new' | 'redo' | 'chroma'
  name: string
  rarity: string | null
  rev: string
  zones: Record<string, AvatarZone>
  head: [number, number, number, number]
  /** clé de pose (`neutral`, `neutral-zones-a`…) → nom du fichier */
  files: Record<string, string>
  createdAt: string
  /** Un chroma : la palette dont il reprend la tenue (null = tenue dessinée) et ses couleurs */
  base?: string | null
  values?: Record<string, string>
}

/** Un réglage de l'admin par-dessus une palette ; `hidden` : seulement à qui l'a déjà */
export interface PaletteOverride {
  name?: string
  rarity?: string
  hidden?: boolean
}

export interface CustomSkins {
  skins: CustomSkin[]
  /** `avatar:palette` → réglage */
  overrides?: Record<string, PaletteOverride>
}

export const skinFileUrl = (s: Pick<CustomSkin, 'avatar' | 'outfit' | 'rev'>, file: string) =>
  `${API_BASE_URL}/api/skins/files/${s.avatar}/${s.outfit}/${s.rev}/${file}`

let skins: Promise<CustomSkins> | null = null
/** L'atelier vient d'écrire : la réponse gardée par le navigateur est périmée */
let edited = false

/** La liste publique, lue une fois (serveur muet : aucun skin, le jeu continue) */
export function loadCustomSkins() {
  skins ??= fetch(`${API_BASE_URL}/api/skins`, {
    credentials: 'include',
    cache: edited ? 'reload' : 'default',
  })
    .then((r) => (r.ok ? (r.json() as Promise<CustomSkins>) : { skins: [] }))
    .catch(() => ({ skins: [] }))
  return skins
}

/** Après un enregistrement ou un retrait : la liste et les manifestes se relisent */
export function forgetCustomSkins() {
  edited = true
  skins = null
}

/** Le manifeste avec les skins de l'atelier de ce personnage (copie : l'original reste intact) */
export function mergeCustomSkins(
  m: AvatarManifest,
  { skins: all, overrides = {} }: CustomSkins
): AvatarManifest {
  const mine = all.filter((s) => s.avatar === m.id)
  if (!mine.length && !Object.keys(overrides).some((key) => key.startsWith(`${m.id}:`))) return m
  const outfits = m.outfits.map((o) => ({ ...o }))
  const listed = [...outfits[0].palettes]
  const list = (palette: AvatarPalette) => {
    if (listed.some((p) => p.id === palette.id)) return
    const platine = listed.findIndex((p) => p.id === 'platine')
    listed.splice(platine >= 0 ? platine : listed.length, 0, palette)
  }
  for (const s of mine) {
    if (s.kind === 'chroma') continue
    const frames: AvatarOutfit['frames'] = {}
    for (const pose of POSES as readonly Pose[]) {
      const masks = ['a', 'b'].map((p) => s.files[`${pose}-zones-${p}`]).filter(Boolean)
      if (s.files[pose])
        frames[pose] = {
          base: skinFileUrl(s, s.files[pose]),
          zones: masks.map((f) => skinFileUrl(s, f)),
        }
    }
    const outfit: AvatarOutfit = {
      id: s.outfit,
      name: { fr: s.name },
      frames,
      palettes: [],
      zones: s.zones,
      framing: { full: [0, 0, 512, 768], head: s.head },
    }
    const at = outfits.findIndex((o) => o.id === s.outfit)
    if (at > 0) outfits[at] = outfit
    else outfits.push(outfit)
    list({ id: s.outfit, name: { fr: s.name }, values: {}, outfit: s.outfit })
  }
  // après les tenues : un chroma peut en habiller une de l'atelier
  for (const s of mine) {
    if (s.kind !== 'chroma') continue
    list({
      id: s.outfit,
      name: { fr: s.name },
      values: s.values ?? {},
      outfit: listed.find((p) => p.id === s.base)?.outfit,
    })
  }
  outfits[0] = {
    ...outfits[0],
    palettes: listed.map((p) => {
      const name = overrides[`${m.id}:${p.id}`]?.name
      return name ? { ...p, name: { fr: name } } : p
    }),
  }
  // la version change avec chaque révision : le cache des cuissons ne ressert pas l'ancienne
  const revs = mine.map((s) => `+${s.rev}`).join('')
  return { ...m, version: `${m.version}${revs}`, outfits }
}
