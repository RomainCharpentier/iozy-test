import { toast } from 'sonner'
import { soundManager } from '@/utils/sounds'

// En haut au centre : à droite, le message recouvrirait les boutons de l'en-tête
const TOAST_POSITION = 'top-center' as const

/** L'adresse à partager pour entrer dans un salon */
export const inviteLinkOf = (roomCode: string) =>
  `${window.location.origin}${import.meta.env.BASE_URL}rejoindre/${roomCode}`

export async function copyInviteLink(link: string) {
  try {
    // Hors contexte sécurisé (http sur le réseau local), navigator.clipboard n'existe pas
    if (!navigator.clipboard?.writeText) {
      throw new Error('Presse-papiers indisponible')
    }
    await navigator.clipboard.writeText(link)
    soundManager.play('copied')
    toast.success('Lien du salon copié', { position: TOAST_POSITION })
  } catch (err) {
    console.error('Erreur lors de la copie du lien de salon :', err)
    // Le lien reste accessible : affiché en clair pour une copie manuelle
    toast.error('Impossible de copier le lien du salon', {
      description: link,
      duration: 15000,
      position: TOAST_POSITION,
    })
  }
}
