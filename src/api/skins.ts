import { apiRequest } from '@/api/client'
import type { Rarity } from '@/api/account'
import type { CustomSkin, CustomSkins, PaletteOverride } from '@/lib/avatar/customSkins'
import type { AvatarZone } from '@/lib/avatar/manifest'

export interface SkinUpload {
  avatar: string
  outfit: string
  name?: string
  rarity?: Rarity
  zones: Record<string, AvatarZone>
  head: [number, number, number, number]
  /** data URL par clé : `neutral`, `neutral-zones-a`… */
  files: Record<string, string>
}

/** Les couleurs d'une tenue changées, sans image (`base` : sa palette, null = tenue dessinée) */
export interface ChromaUpload {
  avatar: string
  id: string
  base: string | null
  name: string
  rarity: Rarity
  values: Record<string, string>
}

export interface OutfitRequest {
  character: string
  colours: string
  accessories: string
  description: string
  freeAccessories: boolean
  /** modifier un skin : son nom ; la description ne dit alors que ce qui change */
  currentOutfit?: string
}

/** Les skins de l'atelier (server/handlers/skinHandlers.js) ; écrire est réservé aux admins */
export const skinsApi = {
  list: (): Promise<CustomSkins> => apiRequest('/api/skins'),
  save: (skin: SkinUpload): Promise<{ skin: CustomSkin }> =>
    apiRequest('/api/skins', { method: 'POST', body: JSON.stringify(skin) }),
  saveChroma: (chroma: ChromaUpload): Promise<{ skin: CustomSkin }> =>
    apiRequest('/api/skins/chroma', { method: 'POST', body: JSON.stringify(chroma) }),
  /** Nom, rareté, visibilité d'un skin, du jeu ou de l'atelier */
  update: (avatar: string, palette: string, change: PaletteOverride): Promise<void> =>
    apiRequest(`/api/skins/${encodeURIComponent(avatar)}/${encodeURIComponent(palette)}`, {
      method: 'PATCH',
      body: JSON.stringify(change),
    }),
  /** La tenue décrite en français → la tenue du prompt, en anglais (503 sans IA sur le serveur) */
  writeOutfit: (req: OutfitRequest): Promise<{ outfit: string; notes: string }> =>
    apiRequest('/api/skins/outfit', { method: 'POST', body: JSON.stringify(req) }),
  remove: (avatar: string, outfit: string): Promise<void> =>
    apiRequest(`/api/skins/${encodeURIComponent(avatar)}/${encodeURIComponent(outfit)}`, {
      method: 'DELETE',
    }),
}
