import styles from '@/pages/AvatarLabPage/AvatarLab.module.scss'
import SectionHeader from '@/components/common/SectionHeader'
import ChibiView, { type ChibiMotion } from '@/components/avatar/ChibiView'
import type { AvatarLook, AvatarManifest, Pose } from '@/lib/avatar/manifest'

const HEADS = [24, 32, 40, 64, 96]
const BODIES = [48, 72, 96, 144]
const OTHERS = [
  { name: 'Malik', score: 840 },
  { name: 'Inès', score: 615 },
  { name: 'Tom', score: 390 },
]

/** L'avatar choisi aux tailles où le jeu l'affiche : pastilles (tête), petites vues en pied, une liste. */
export default function SizesPreview({
  look,
  pose,
  motion,
  motionKey,
  manifests,
}: {
  look: AvatarLook
  pose: Pose
  motion: ChibiMotion
  motionKey: number
  manifests: AvatarManifest[]
}) {
  const others = OTHERS.map((o, i) => {
    const m =
      manifests[(manifests.findIndex((x) => x.id === look.avatar) + i + 1) % manifests.length]
    return { ...o, look: { avatar: m.id, palette: m.outfits[0].palettes[(i + 1) % 3]?.id } }
  })
  return (
    <section className={styles.sizes}>
      <SectionHeader
        title="En petit"
        subtitle="La tête est cadrée une fois par avatar sur la pose neutre : changer de pose ne bouge pas le zoom"
      />
      <div className={styles.sizesGrid}>
        <div className={styles.sizeGroup}>
          <h3 className={styles.label}>Tête</h3>
          <div className={styles.sizeRow}>
            {HEADS.map((s) => (
              <figure key={s} className={styles.sizeItem}>
                <ChibiView
                  look={look}
                  pose={pose}
                  crop="head"
                  className={styles.headDisc}
                  motion={motion}
                  motionKey={motionKey}
                  height={s}
                  label=""
                />
                <figcaption>{s} px</figcaption>
              </figure>
            ))}
          </div>
        </div>
        <div className={styles.sizeGroup}>
          <h3 className={styles.label}>En pied</h3>
          <div className={styles.sizeRow}>
            {BODIES.map((s) => (
              <figure key={s} className={styles.sizeItem}>
                <ChibiView
                  look={look}
                  pose={pose}
                  motion={motion}
                  motionKey={motionKey}
                  height={s}
                  label=""
                />
                <figcaption>{s} px</figcaption>
              </figure>
            ))}
          </div>
        </div>
        <div className={styles.sizeGroup}>
          <h3 className={styles.label}>Dans la liste des joueurs</h3>
          <ol className={styles.playerList}>
            {[{ name: 'Toi', score: 920, look }, ...others].map((p, i) => (
              <li key={p.name} className={styles.playerRow}>
                <span className={styles.playerRank}>{i + 1}</span>
                <ChibiView
                  look={p.look}
                  pose={i === 0 ? pose : 'neutral'}
                  crop="head"
                  className={styles.headDisc}
                  motion={i === 0 ? motion : null}
                  motionKey={motionKey}
                  height={40}
                  label=""
                />
                <span className={styles.playerName}>{p.name}</span>
                <span className={styles.playerScore}>{p.score}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
