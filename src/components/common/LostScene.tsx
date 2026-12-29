import type { ReactNode } from 'react'
import Scene from '@/components/common/Scene'
import { GUEST_CHIBI } from '@/lib/avatar/player'
import styles from '@/components/common/LostScene.module.scss'

/** Rien à cette adresse (code inconnu, serveur muet, page introuvable) : la scène en grand, l'Invité déçu */
export default function LostScene({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Scene
      figures={[{ id: 'guest', look: GUEST_CHIBI, pose: 'sad' }]}
      className={styles.lost}
      labelledBy="lost-title"
    >
      <div className={styles.text}>
        <h1 id="lost-title" className={styles.title}>
          {title}
        </h1>
        {children}
      </div>
    </Scene>
  )
}
