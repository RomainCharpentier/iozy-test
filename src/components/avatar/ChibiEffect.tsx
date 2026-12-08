import styles from '@/components/avatar/ChibiEffect.module.scss'
import type { CSSProperties } from 'react'
import ChibiView from '@/components/avatar/ChibiView'
import type { AvatarLook } from '@/lib/avatar/manifest'
import { sceneOf } from '@/lib/avatar/player'

/** Les effets du catalogue (`server/domain/progress.js`, case `effect`) ; « aucun » n'en dessine pas */
export type ChibiEffectId = 'ondes' | 'halo' | 'eclats' | 'egaliseur' | 'projecteur' | 'prisme'

// Combien d'éléments chaque effet pose (anneaux, barres, éclats…) : le CSS place chacun
const PARTS: Record<ChibiEffectId, number> = {
  ondes: 3,
  halo: 1,
  eclats: 8,
  egaliseur: 9,
  projecteur: 2,
  prisme: 7,
}

/**
 * L'effet d'un joueur, dessiné par le moteur autour de son chibi (la charte des avatars n'en
 * peint aucun). Il remplit son parent, la boîte 2:3 du chibi en pied, pieds en bas, et se pose
 * derrière lui. Ses couleurs sont celles de la nuit (le décor est une scène éclairée, quel que
 * soit le thème) ; sous mouvement réduit, il reste immobile.
 */
export default function ChibiEffect({ effect }: { effect?: string | null }) {
  if (!effect || !Object.hasOwn(PARTS, effect)) return null
  const count = PARTS[effect as ChibiEffectId]
  return (
    <span className={styles.effect} data-effect={effect} data-theme="dark" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <i key={i} style={{ '--i': i } as CSSProperties} />
      ))}
    </span>
  )
}

/**
 * Un effet en vignette (inventaire, carte de paquet) : le chibi en pied sur un décor, l'effet
 * autour. Remplit son parent ; sans décor, un fond de nuit.
 */
export function EffectPreview({
  effect,
  look,
  bg,
}: {
  effect: string
  look: AvatarLook
  bg?: string | null
}) {
  const scene = sceneOf(bg)
  return (
    <span
      className={styles.preview}
      data-theme="dark"
      style={scene ? { backgroundImage: `url(${scene})` } : undefined}
    >
      <span className={styles.previewBox}>
        <ChibiEffect effect={effect} />
        <ChibiView look={look} motion={null} label="" className={styles.previewChibi} />
      </span>
    </span>
  )
}
