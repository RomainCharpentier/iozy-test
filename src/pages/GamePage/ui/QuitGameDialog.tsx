import ConfirmDialog from '@/components/common/ConfirmDialog'

interface QuitGameDialogProps {
  isOpen: boolean
  isHost: boolean
  /** Personne d'autre dans le salon : il se ferme au départ */
  alone: boolean
  isGameEnded: boolean
  onLeaveRoom: () => void
  onEndGame: () => void
  onCancel: () => void
}

/** Texte de la confirmation de sortie (exporté pour les tests) */
export function getQuitConfirmMessage(isHost: boolean, alone: boolean): string {
  if (alone) return 'Le salon se ferme avec toi.'
  const base = "Tu ne pourras revenir qu'avec le lien du salon."
  return isHost ? `${base} L'hôte sera transmis à un autre joueur.` : base
}

/**
 * Confirmation avant de quitter (barre du haut et écran de fin) : chemin de sortie unique,
 * qui quitte le salon côté serveur AVANT de revenir à l'accueil (pas de joueur fantôme).
 */
export default function QuitGameDialog({
  isOpen,
  isHost,
  alone,
  isGameEnded,
  onLeaveRoom,
  onEndGame,
  onCancel,
}: QuitGameDialogProps) {
  return (
    <ConfirmDialog
      isOpen={isOpen}
      title={isGameEnded ? 'Quitter le salon ?' : 'Quitter la partie ?'}
      message={getQuitConfirmMessage(isHost, alone)}
      confirmText="Quitter"
      cancelText="Rester"
      variant="danger"
      onConfirm={() => {
        onLeaveRoom()
        onEndGame()
      }}
      onCancel={onCancel}
    />
  )
}
