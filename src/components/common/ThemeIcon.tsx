import { themeLookOf } from '@/lib/game/themeLook'

interface ThemeIconProps {
  categoryId: string
  size?: number
  /** Au ton du thème (défaut) ; sinon la couleur du texte autour */
  colored?: boolean
  className?: string
}

/** L'icône d'un thème, décorative : le nom du thème est toujours écrit à côté */
export default function ThemeIcon({
  categoryId,
  size = 16,
  colored = true,
  className,
}: ThemeIconProps) {
  const { Icon, tone } = themeLookOf(categoryId)
  return (
    <Icon
      size={size}
      color={colored ? tone : 'currentColor'}
      className={className}
      aria-hidden="true"
    />
  )
}
