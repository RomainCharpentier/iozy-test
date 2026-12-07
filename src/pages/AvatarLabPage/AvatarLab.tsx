import { useEffect, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import styles from '@/pages/AvatarLabPage/AvatarLab.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import SectionHeader from '@/components/common/SectionHeader'
import ChibiView, { type ChibiMotion } from '@/components/avatar/ChibiView'
import LobbyPreview from '@/pages/AvatarLabPage/LobbyPreview'
import SizesPreview from '@/pages/AvatarLabPage/SizesPreview'
import { bakeStats, loadCatalogue, loadManifest } from '@/lib/avatar/bake'
import type { AvatarLook, AvatarManifest, Pose } from '@/lib/avatar/manifest'

const POSE_LABELS: Record<Pose, string> = { neutral: 'Neutre', happy: 'Contente', sad: 'Déçue' }
const MOTION_OF: Record<Pose, ChibiMotion> = { neutral: 'breath', happy: 'hop', sad: 'shake' }

/** L'atelier des avatars chibi : choisir avatar, palette et pose, et voir un salon de 12. */
export default function AvatarLab() {
  const [manifests, setManifests] = useState<AvatarManifest[] | null>(null)
  const [error, setError] = useState(false)
  const [look, setLook] = useState<AvatarLook>({ avatar: 'pulsar', palette: 'origin' })
  const [pose, setPose] = useState<Pose>('neutral')
  const [replay, setReplay] = useState(0)
  const [, setTick] = useState(0)

  useEffect(() => {
    loadCatalogue()
      .then((entries) => Promise.all(entries.map((e) => loadManifest(e.id))))
      .then(setManifests)
      .catch(() => setError(true))
    const timer = window.setInterval(() => setTick((t) => t + 1), 1000)
    return () => window.clearInterval(timer)
  }, [])

  if (error) return <p className={styles.note}>Le catalogue des avatars ne se charge pas.</p>
  if (!manifests) return <p className={styles.note}>Chargement des avatars…</p>

  const current = manifests.find((m) => m.id === look.avatar) ?? manifests[0]
  const outfit = current.outfits[0]
  const choose = (next: Partial<AvatarLook>) => setLook((l) => ({ ...l, ...next }))
  const name = current.meta.name.fr

  return (
    <div className={styles.page}>
      <SectionHeader
        level={1}
        title="Atelier des avatars"
        subtitle={`${manifests.length} avatars · rendu du moteur sur des images de test, pas des illustrations finales`}
      />

      <div className={styles.workshop}>
        <section className={styles.stage} aria-label="Aperçu">
          <ChibiView
            look={look}
            pose={pose}
            motion={MOTION_OF[pose]}
            motionKey={replay}
            height={440}
            label={`${name}, ${POSE_LABELS[pose].toLowerCase()}`}
          />
          <div className={styles.stageBar}>
            <div className={styles.chips} role="group" aria-label="Expression">
              {(Object.keys(POSE_LABELS) as Pose[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`${ds.chip} ${p === pose ? ds.chipActive : ''}`}
                  aria-pressed={p === pose}
                  onClick={() => {
                    setPose(p)
                    setReplay((r) => r + 1)
                  }}
                >
                  {POSE_LABELS[p]}
                </button>
              ))}
            </div>
            <button
              type="button"
              className={`${ds.btn} ${ds.btnSecondary}`}
              onClick={() => setReplay((r) => r + 1)}
            >
              <RotateCcw size={16} aria-hidden="true" /> Rejouer
            </button>
          </div>
        </section>

        <div className={styles.panel}>
          <section>
            <h2 className={styles.label}>Avatar</h2>
            <div className={styles.tiles}>
              {manifests.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={styles.tile}
                  aria-pressed={m.id === current.id}
                  onClick={() => choose({ avatar: m.id, palette: 'origin' })}
                >
                  <ChibiView look={{ avatar: m.id }} motion={null} height={132} label="" />
                  <span className={styles.tileName}>{m.meta.name.fr}</span>
                  <span className={styles.tileMeta}>{m.meta.universe}</span>
                </button>
              ))}
            </div>
          </section>

          <section>
            <h2 className={styles.label}>
              Palette <span className={styles.labelDim}>· tenue {outfit.name.fr}</span>
            </h2>
            <div className={styles.tiles}>
              {outfit.palettes.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={styles.tile}
                  aria-pressed={(look.palette ?? 'origin') === p.id}
                  onClick={() => choose({ palette: p.id })}
                >
                  <ChibiView
                    look={{ ...look, palette: p.id }}
                    motion={null}
                    height={132}
                    label=""
                  />
                  <span className={styles.tileName}>{p.name.fr}</span>
                </button>
              ))}
            </div>
          </section>

          <p className={styles.note}>
            {bakeStats.bakes} images recolorées · dernière en {bakeStats.lastMs.toFixed(0)} ms ·
            moyenne {(bakeStats.totalMs / Math.max(1, bakeStats.bakes)).toFixed(0)} ms
          </p>
        </div>
      </div>

      <SizesPreview
        look={look}
        pose={pose}
        motion={MOTION_OF[pose]}
        motionKey={replay}
        manifests={manifests}
      />

      <LobbyPreview manifests={manifests} />
    </div>
  )
}
