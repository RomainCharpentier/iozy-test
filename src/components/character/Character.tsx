import { useId, useMemo } from 'react'
import styles from '@/components/character/Character.module.scss'
import {
  auraOf,
  cheerOf,
  drawCharacter,
  idleOf,
  type CharacterSpec,
  type Crop,
  type Expression,
  type Pose,
} from '@/components/character/parts'

interface CharacterProps {
  spec: Partial<CharacterSpec> | null | undefined
  expression?: Expression
  pose?: Pose
  crop?: Crop
  /** Un saut (trouvaille) : changer la clé du composant pour le rejouer */
  hop?: boolean
  /** Montre la trouvaille en boucle (atelier) */
  demo?: boolean
  className?: string
}

/**
 * Le personnage 2D d'un joueur, dessiné en calques SVG (voir `parts.ts`). Décoratif :
 * le nom du joueur est toujours écrit à côté.
 */
export default function Character({
  spec,
  expression = 'neutre',
  pose = 'repos',
  crop = 'corps',
  hop = false,
  demo = false,
  className = '',
}: CharacterProps) {
  const id = useId()
  const svg = useMemo(
    () => drawCharacter(spec, { ids: `pz${id}`, expression, pose, crop }),
    [spec, id, expression, pose, crop]
  )
  // Chacun cligne à son rythme
  const delay = useMemo(() => {
    let h = 0
    for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 6000
    return `${-h}ms`
  }, [id])
  return (
    <span
      className={`${styles.character} ${hop ? styles.hop : ''} ${demo ? styles.demo : ''} ${className}`.trim()}
      style={{ ['--blink-delay' as string]: delay }}
      data-crop={crop}
      data-expression={expression}
      // Animations choisies : au repos, quand il trouve, l'effet (Character.module.scss)
      data-idle={idleOf(spec)}
      data-cheer={cheerOf(spec)}
      data-aura={auraOf(spec)}
      aria-hidden="true"
      // Le SVG n'est fait que des tables de parts.ts : aucun texte reçu n'y entre
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}
