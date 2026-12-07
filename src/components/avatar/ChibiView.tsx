import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import styles from '@/components/avatar/ChibiView.module.scss'
import { bakeAvatar } from '@/lib/avatar/bake'
import type { AvatarLook, Pose } from '@/lib/avatar/manifest'

/** Mouvements faits par le moteur (la charte n'en dessine aucun) : coupés sous mouvement réduit. */
export type ChibiMotion = 'breath' | 'hop' | 'cheer' | 'shake' | 'slump'

/** `full` : en pied, 2:3, pieds en bas. `head` : la tête dans un carré (pastilles, listes, petites tailles). */
export type ChibiCrop = 'full' | 'head'

type Baked = Awaited<ReturnType<typeof bakeAvatar>>

/**
 * Un avatar chibi recoloré. `height` en px CSS : la hauteur en pied (la largeur suit, 2:3), le
 * côté du carré en tête ; sans `height`, `className` donne la taille (pastille, scène) et
 * l'image s'y loge, pieds en bas. Changer `motionKey` rejoue le mouvement ; `delayMs` décale les
 * joueurs d'un salon ; `className` habille aussi le cadre (forme, fond).
 */
export default function ChibiView({
  look,
  pose = 'neutral',
  crop = 'full',
  motion = 'breath',
  motionKey = 0,
  delayMs = 0,
  height,
  label,
  className = '',
}: {
  look: AvatarLook
  pose?: Pose
  crop?: ChibiCrop
  motion?: ChibiMotion | null
  motionKey?: number | string
  delayMs?: number
  height?: number
  label: string
  className?: string
}) {
  const frameRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [baked, setBaked] = useState<Baked | null>(null)
  const [failed, setFailed] = useState(false)
  const width =
    height === undefined ? undefined : crop === 'head' ? height : Math.round((height * 2) / 3)

  useEffect(() => {
    let alive = true
    bakeAvatar(look, pose)
      .then((b) => {
        if (!alive) return
        setBaked(b)
        setFailed(false)
      })
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
    // le look est relu champ par champ : un objet recréé à chaque rendu ne relance pas la cuisson
  }, [look.avatar, look.outfit, look.palette, pose])

  // Rejouer un mouvement recrée le canvas (clé ci-dessous) : on redessine avant l'affichage.
  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !baked) return
    const { image, framing } = baked
    const [sx, sy, sw, sh] = framing[crop] ?? [0, 0, image.width, image.height]
    const dpr = window.devicePixelRatio || 1
    const frame = frameRef.current!
    // shortcut: taille lue une fois au dessin ; ajouter un ResizeObserver si un cadre change de taille en place
    const fit = Math.min(frame.clientWidth / sw, frame.clientHeight / sh) || 1
    // jamais plus de pixels que la source n'en a dans le cadrage : agrandir n'apporte rien
    canvas.width = Math.max(1, Math.round(sw * Math.min(1, fit * dpr)))
    canvas.height = Math.max(1, Math.round((canvas.width * sh) / sw))
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    const k = canvas.width / sw
    ctx.drawImage(image, -sx * k, -sy * k, image.width * k, image.height * k)
  }, [baked, crop, width, motion, motionKey])

  return (
    <div
      ref={frameRef}
      className={`${styles.frame} ${crop === 'head' ? styles.head : ''} ${className}`.trim()}
      style={{ width, height, '--chibi-delay': `${delayMs}ms` } as CSSProperties}
      // sans libellé, l'avatar est décoratif (le bouton qui le contient se nomme lui-même)
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    >
      <div
        key={`${motion}-${motionKey}`}
        className={`${styles.body} ${motion ? styles[motion] : ''}`}
        data-ready={baked ? true : undefined}
      >
        <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
      </div>
      {failed && crop === 'full' && <span className={styles.missing}>Avatar indisponible</span>}
    </div>
  )
}
