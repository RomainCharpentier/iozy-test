// L'atelier des skins : enregistrer ou retirer un skin, puis relire skins et manifestes pour que
// la page (et toute vue déjà ouverte) montre la nouvelle version.
import { skinsApi, type SkinUpload } from '@/api/skins'
import { reloadCustomSkins } from '@/lib/avatar/bake'
import { loadCustomSkins } from '@/lib/avatar/customSkins'
import { CHARACTER_BRIEFS } from '@/lib/avatar/skinPrompt'

export const loadWorkshopSkins = () => loadCustomSkins()

export async function saveSkin(skin: SkinUpload) {
  const { skin: saved } = await skinsApi.save(skin)
  reloadCustomSkins()
  return saved
}

export async function removeSkin(avatar: string, outfit: string) {
  await skinsApi.remove(avatar, outfit)
  reloadCustomSkins()
}

/** Ce que l'admin veut, en français → la tenue du prompt en anglais, adaptée au personnage */
export function writeOutfit(
  avatar: string,
  description: string,
  freeAccessories: boolean,
  currentOutfit?: string
) {
  const c = CHARACTER_BRIEFS[avatar]
  return skinsApi.writeOutfit({
    character: c.name,
    colours: c.colours,
    accessories: currentOutfit
      ? 'those of the current outfit, as in the attached image'
      : c.accessories,
    description,
    freeAccessories,
    ...(currentOutfit ? { currentOutfit } : {}),
  })
}
