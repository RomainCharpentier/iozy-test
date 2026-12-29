import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import styles from '@/components/avatar/ChibiView.module.scss'
import { bakeAvatar } from '@/lib/avatar/bake'
import type { AvatarLook, Pose } from '@/lib/avatar/manifest'

/** Mouvements faits par le moteur (la charte n'en dessine aucun) : coupés sous mouvement réduit. */
export type ChibiMotion = 'breath' | 'hop' | 'cheer' | 'shake' | 'slump' | 'dance' | 'spin'

/** `full` : en pied, 2:3, pieds en bas. `head` : la tête dans un carré (pastilles, listes, petites
 *  tailles). `bust` : la tête et le haut du corps, 28:29 (places de la partie). */
export type ChibiCrop = 'full' | 'head' | 'bust'

type Rect = [number, number, number, number]

/** Le buste se déduit de la tête : la même échelle pour tous, mascottes comprises */
const bustOf = ([x, y, side]: Rect): Rect => [
  x - side * 0.2,
  Math.max(0, y - side * 0.06),
  side * 1.4,
  side * 1.45,
]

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
  // Immobile par défaut : seuls la victoire, l'échec et la danse demandée par le joueur bougent
  motion = null,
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
  const sheenRef = useRef<HTMLSpanElement>(null)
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
  }, [look.avatar, look.outfit, look.palette, look.chroma, pose])

  // Rejouer un mouvement recrée le canvas (clé ci-dessous) : on redessine avant l'affichage.
  // La toile est dessinée à la taille affichée : réduite par le CSS, elle crénelle (pastilles).
  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const frame = frameRef.current
    if (!canvas || !frame || !baked) return
    const { image, shine, framing } = baked
    const [sx, sy, sw, sh] = (crop === 'bust' && framing.head
      ? bustOf(framing.head)
      : framing[crop]) ?? [0, 0, image.width, image.height]
    let drawn = ''
    const draw = () => {
      const dpr = window.devicePixelRatio || 1
      const fit = Math.min(frame.clientWidth / sw, frame.clientHeight / sh)
      if (!fit) return // cadre pas encore posé (onglet caché, menu fermé) : l'observateur rappellera
      // jamais plus de pixels que la source n'en a dans le cadrage : agrandir n'apporte rien
      const w = Math.max(1, Math.round(sw * Math.min(1, fit * dpr)))
      const h = Math.max(1, Math.round((w * sh) / sw))
      if (drawn === `${w}x${h}`) return
      drawn = `${w}x${h}`
      canvas.width = w
      canvas.height = h
      const paint = (target: HTMLCanvasElement, source: ImageBitmap) => {
        const ctx = target.getContext('2d')!
        ctx.imageSmoothingQuality = 'high'
        const k = w / sw
        ctx.drawImage(source, -sx * k, -sy * k, source.width * k, source.height * k)
      }
      paint(canvas, image)
      // Le reflet d'un fini or ou platine ne passe que sur ses parties colorées (`shineOf`)
      if (sheenRef.current && shine) {
        const mask = document.createElement('canvas')
        mask.width = w
        mask.height = h
        paint(mask, shine)
        sheenRef.current.style.maskImage = `url(${mask.toDataURL()})`
      }
    }
    draw()
    if (typeof ResizeObserver === 'undefined') return // jsdom
    const observer = new ResizeObserver(draw)
    observer.observe(frame)
    return () => observer.disconnect()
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
        data-finish={baked?.finish ?? undefined}
        style={
          baked?.finish
            ? ({ '--finish-glow': baked.glow, '--finish-light': baked.light } as CSSProperties)
            : undefined
        }
      >
        <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
        {(baked?.finish === 'gold' || baked?.finish === 'platinum') && (
          <span ref={sheenRef} className={styles.sheen} data-theme="dark" aria-hidden="true" />
        )}
      </div>
      {failed && crop === 'full' && <span className={styles.missing}>Avatar indisponible</span>}
    </div>
  )
}
