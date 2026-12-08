import { apiRequest } from '@/api/client'
import type { CustomSkin } from '@/lib/avatar/customSkins'
import type { AvatarZone } from '@/lib/avatar/manifest'

export interface SkinUpload {
  avatar: string
  outfit: string
  name?: string
  rarity?: 'legendaire' | 'mythique'
  zones: Record<string, AvatarZone>
  head: [number, number, number, number]
  /** data URL par clé : `neutral`, `neutral-zones-a`… */
  files: Record<string, string>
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
  list: (): Promise<{ skins: CustomSkin[] }> => apiRequest('/api/skins'),
  save: (skin: SkinUpload): Promise<{ skin: CustomSkin }> =>
    apiRequest('/api/skins', { method: 'POST', body: JSON.stringify(skin) }),
  /** La tenue décrite en français → la tenue du prompt, en anglais (503 sans IA sur le serveur) */
  writeOutfit: (req: OutfitRequest): Promise<{ outfit: string; notes: string }> =>
    apiRequest('/api/skins/outfit', { method: 'POST', body: JSON.stringify(req) }),
  remove: (avatar: string, outfit: string): Promise<void> =>
    apiRequest(`/api/skins/${encodeURIComponent(avatar)}/${encodeURIComponent(outfit)}`, {
      method: 'DELETE',
    }),
}
