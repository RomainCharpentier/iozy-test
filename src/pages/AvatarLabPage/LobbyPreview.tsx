import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import styles from '@/pages/AvatarLabPage/AvatarLab.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import SectionHeader from '@/components/common/SectionHeader'
import ChibiView, { type ChibiMotion } from '@/components/avatar/ChibiView'
import type { AvatarLook, AvatarManifest, Pose } from '@/lib/avatar/manifest'

const NAMES = [
  'Léa',
  'Malik',
  'Inès',
  'Tom',
  'Yuna',
  'Sacha',
  'Nora',
  'Ilyes',
  'Jade',
  'Hugo',
  'Lina',
  'Noé',
]
type Scene = 'salon' | 'extrait' | 'revelation' | 'fin'
const SCENES: { id: Scene; label: string }[] = [
  { id: 'salon', label: 'Salon' },
  { id: 'extrait', label: 'Extrait' },
  { id: 'revelation', label: 'Révélation' },
  { id: 'fin', label: 'Fin de partie' },
]
// qui a trouvé à la révélation, et le classement final (index des joueurs)
const FOUND = new Set([0, 2, 3, 5, 8, 10, 11])
const RANKING = [5, 0, 8, 2, 11, 3, 10, 1, 4, 6, 7, 9]

function stateOf(scene: Scene, i: number): { pose: Pose; motion: ChibiMotion | null } {
  if (scene === 'revelation')
    return FOUND.has(i) ? { pose: 'happy', motion: 'hop' } : { pose: 'sad', motion: 'shake' }
  if (scene === 'fin') {
    const rank = RANKING.indexOf(i)
    if (rank === 0) return { pose: 'happy', motion: 'cheer' }
    if (rank < 3) return { pose: 'happy', motion: 'hop' }
    return rank < 8 ? { pose: 'neutral', motion: 'breath' } : { pose: 'sad', motion: 'slump' }
  }
  return { pose: 'neutral', motion: 'breath' }
}

/** Un salon public de 12 : chaque joueur a son avatar et sa palette, rien n'est envoyé. */
export default function LobbyPreview({ manifests }: { manifests: AvatarManifest[] }) {
  const [scene, setScene] = useState<Scene>('salon')
  const [replay, setReplay] = useState(0)
  const [heads, setHeads] = useState(false)
  const players = NAMES.map((name, i) => {
    const m = manifests[i % manifests.length]
    const palettes = m.outfits[0].palettes
    const look: AvatarLook = {
      avatar: m.id,
      palette: palettes[Math.floor(i / manifests.length) % palettes.length].id,
    }
    return { name, look, avatarName: m.meta.name.fr }
  })
  const found = scene === 'revelation' ? FOUND.size : null

  return (
    <section className={styles.lobby}>
      <SectionHeader
        title="Un salon de 12"
        subtitle={
          found !== null
            ? `${found} joueurs sur 12 ont trouvé`
            : 'Les poses suivent les événements de la partie, décalées de 70 ms par joueur'
        }
        action={
          <button
            type="button"
            className={`${ds.btn} ${ds.btnSecondary}`}
            onClick={() => setReplay((r) => r + 1)}
          >
            <RotateCcw size={16} aria-hidden="true" /> Rejouer
          </button>
        }
      />
      <div className={styles.stageBar}>
        <div className={styles.chips} role="group" aria-label="Moment de la partie">
          {SCENES.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`${ds.chip} ${s.id === scene ? ds.chipActive : ''}`}
              aria-pressed={s.id === scene}
              onClick={() => {
                setScene(s.id)
                setReplay((r) => r + 1)
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className={styles.chips} role="group" aria-label="Vue">
          {[
            { id: false, label: 'En pied' },
            { id: true, label: 'Têtes' },
          ].map((v) => (
            <button
              key={v.label}
              type="button"
              className={`${ds.chip} ${v.id === heads ? ds.chipActive : ''}`}
              aria-pressed={v.id === heads}
              onClick={() => setHeads(v.id)}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>
      <ol className={`${styles.lobbyGrid} ${heads ? styles.lobbyHeads : ''}`}>
        {(scene === 'fin' ? RANKING : players.map((_, i) => i)).map((i, seat) => {
          const p = players[i]
          const { pose, motion } = stateOf(scene, i)
          const rank = RANKING.indexOf(i) + 1
          return (
            <li key={p.name} className={styles.seat}>
              <ChibiView
                look={p.look}
                pose={pose}
                crop={heads ? 'head' : 'full'}
                className={heads ? styles.headDisc : undefined}
                motion={motion}
                motionKey={replay}
                delayMs={seat * 70}
                height={heads ? 64 : 150}
                label={`${p.name} (${p.avatarName})`}
              />
              <span className={styles.seatName}>
                {scene === 'fin' && <span className={styles.rank}>{rank}</span>}
                {p.name}
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
