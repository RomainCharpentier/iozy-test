// Les lunettes d'un chibi, dessinées par le moteur sur ses yeux, dans le trait de l'illustration :
// contour encre épais, couleur dedans, verre teinté et un reflet. Les visages sont de 3/4 : le
// verre de l'œil lointain est plus étroit. Pas de branche côté lointain (elle passe derrière).

export type Point = [number, number]

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

/** Les deux yeux d'une pose (manifeste, `rendering.anchor.eyes`) : l'œil proche d'abord */
export interface Eyes {
  near: Point
  far: Point
  /** Rétrécit le verre lointain (une main tout près, par exemple) */
  farScale?: number
}

export const GLASSES = ['rondes', 'carrees', 'soleil', 'neon', 'visiere', 'prisme'] as const
export type GlassesId = (typeof GLASSES)[number]

export const isGlasses = (id: unknown): id is GlassesId =>
  typeof id === 'string' && (GLASSES as readonly string[]).includes(id)

// L'encre du trait des chibis et les tons de nuit de la charte (comme les palettes)
const INK = '#231d33'
const TONES = ['#ff5c9a', '#ffcf5c', '#8fe388', '#4fd8e8', '#a993ff']

// En unités d'écart entre les yeux : l'œil proche en (0, 0), le lointain en (1, 0)
const NEAR_W = 0.42
const FAR_W = 0.3
const HALF_H = 0.34
const INK_W = 0.075
const FRAME_W = 0.04

type Shape = 'round' | 'square' | 'wayfarer'

interface Lens {
  cx: number
  hw: number
}

function lensPath(ctx: CanvasPath, shape: Shape, { cx, hw }: Lens) {
  const hh = HALF_H
  if (shape === 'round') {
    ctx.ellipse(cx, 0, hw, hh, 0, 0, Math.PI * 2)
  } else if (shape === 'square') {
    ctx.roundRect(cx - hw, -hh * 0.85, hw * 2, hh * 1.7, Math.min(hw, hh) * 0.35)
  } else {
    // wayfarer : haut droit et large, bas arrondi et un peu plus étroit
    ctx.moveTo(cx - hw, -hh * 0.8)
    ctx.lineTo(cx + hw, -hh * 0.8)
    ctx.quadraticCurveTo(cx + hw, hh * 0.9, cx + hw * 0.2, hh * 0.95)
    ctx.lineTo(cx - hw * 0.2, hh * 0.95)
    ctx.quadraticCurveTo(cx - hw, hh * 0.9, cx - hw, -hh * 0.8)
    ctx.closePath()
  }
}

/** Un trait au contour encre, puis sa couleur dedans (le contour des illustrations) */
function inked(ctx: Ctx, path: () => void, color: string, width = FRAME_W) {
  ctx.beginPath()
  path()
  ctx.lineWidth = width + INK_W - FRAME_W
  ctx.strokeStyle = INK
  ctx.stroke()
  if (color !== INK) {
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.stroke()
  }
}

/** Le reflet : un trait clair en diagonale dans le verre */
function glint(ctx: Ctx, { cx, hw }: Lens, alpha: number) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = '#ffffff'
  ctx.lineCap = 'round'
  ctx.lineWidth = 0.05
  ctx.beginPath()
  ctx.moveTo(cx - hw * 0.45, HALF_H * 0.15)
  ctx.lineTo(cx - hw * 0.05, -HALF_H * 0.5)
  ctx.stroke()
  ctx.lineWidth = 0.03
  ctx.beginPath()
  ctx.moveTo(cx - hw * 0.05, HALF_H * 0.3)
  ctx.lineTo(cx + hw * 0.2, -HALF_H * 0.1)
  ctx.stroke()
  ctx.restore()
}

/**
 * Dessine les lunettes `id` sur les yeux `eyes` (coordonnées de l'image), aux couleurs de la
 * palette du chibi (`colors` : dominante, accent…). Un id inconnu ne dessine rien.
 */
export function drawGlasses(ctx: Ctx, id: string, eyes: Eyes, colors: Record<string, string>) {
  if (!isGlasses(id)) return
  const [x0, y0] = eyes.near
  const [x1, y1] = eyes.far
  const d = Math.hypot(x1 - x0, y1 - y0)
  if (!d) return
  ctx.save()
  ctx.translate(x0, y0)
  ctx.rotate(Math.atan2(y1 - y0, x1 - x0))
  ctx.scale(d, d)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  const near: Lens = { cx: 0, hw: NEAR_W }
  const far: Lens = { cx: 1, hw: FAR_W * (eyes.farScale ?? 1) }
  const bridge = () => {
    ctx.moveTo(near.cx + near.hw * 0.96, -0.06)
    ctx.quadraticCurveTo(0.56, -0.17, far.cx - far.hw * 0.96, -0.06)
  }
  const arm = () => {
    ctx.moveTo(near.cx - near.hw, -0.08)
    ctx.lineTo(near.cx - near.hw - 0.2, -0.13)
  }

  if (id === 'visiere') {
    drawVisor(ctx, near, far, colors)
    ctx.restore()
    return
  }

  const look = {
    rondes: { shape: 'round', frame: INK, tint: 'rgba(255,255,255,0.14)', glint: 0.75 },
    carrees: {
      shape: 'square',
      frame: colors.accent ?? INK,
      tint: 'rgba(255,255,255,0.12)',
      glint: 0.7,
    },
    soleil: { shape: 'wayfarer', frame: INK, tint: null, glint: 0.85 },
    neon: { shape: 'square', frame: colors.dominant ?? TONES[0], tint: null, glint: 0.7 },
    prisme: { shape: 'round', frame: '#f2c94c', tint: null, glint: 0.8 },
  }[id] as { shape: Shape; frame: string; tint: string | null; glint: number }

  // Les verres
  for (const lens of [near, far]) {
    ctx.beginPath()
    lensPath(ctx, look.shape, lens)
    if (id === 'soleil') {
      const g = ctx.createLinearGradient(0, -HALF_H, 0, HALF_H)
      g.addColorStop(0, 'rgba(35,29,51,0.96)')
      g.addColorStop(1, 'rgba(78,64,118,0.92)')
      ctx.fillStyle = g
    } else if (id === 'prisme') {
      const g = ctx.createLinearGradient(-0.4, -HALF_H, 1.3, HALF_H)
      TONES.forEach((tone, i) => g.addColorStop(i / (TONES.length - 1), `${tone}99`))
      ctx.fillStyle = g
    } else if (id === 'neon') {
      ctx.fillStyle = `${look.frame}33`
    } else {
      ctx.fillStyle = look.tint!
    }
    ctx.fill()
    ctx.save()
    ctx.clip()
    glint(ctx, lens, look.glint)
    ctx.restore()
  }

  // La monture : une lueur de sa couleur pour le néon
  if (id === 'neon') {
    ctx.shadowColor = look.frame
    ctx.shadowBlur = d * 0.18 // le flou ne suit pas l'échelle du contexte
  }
  const width = id === 'rondes' ? 0.03 : id === 'carrees' || id === 'soleil' ? 0.055 : FRAME_W
  inked(ctx, () => lensPath(ctx, look.shape, near), look.frame, width)
  inked(ctx, () => lensPath(ctx, look.shape, far), look.frame, width)
  inked(ctx, bridge, look.frame, width)
  inked(ctx, arm, look.frame, width)
  ctx.restore()
}

/** La visière : un seul écran teinté devant les deux yeux, aux couleurs de la marque */
function drawVisor(ctx: Ctx, near: Lens, far: Lens, colors: Record<string, string>) {
  const left = near.cx - near.hw - 0.06
  const right = far.cx + far.hw + 0.02
  const shape = () => {
    ctx.moveTo(left, -HALF_H * 0.75)
    ctx.quadraticCurveTo((left + right) / 2, -HALF_H * 1.05, right, -HALF_H * 0.8)
    ctx.quadraticCurveTo(right + 0.04, HALF_H * 0.55, right - 0.1, HALF_H * 0.85)
    ctx.quadraticCurveTo(0.62, HALF_H * 1.1, 0.56, HALF_H * 0.55) // l'encoche du nez
    ctx.quadraticCurveTo(0.5, HALF_H * 1.1, left + 0.1, HALF_H * 0.9)
    ctx.quadraticCurveTo(left - 0.04, HALF_H * 0.55, left, -HALF_H * 0.75)
    ctx.closePath()
  }
  ctx.beginPath()
  shape()
  const g = ctx.createLinearGradient(left, 0, right, 0)
  g.addColorStop(0, '#ff5c9acc')
  g.addColorStop(0.5, '#a993ffcc')
  g.addColorStop(1, '#4fd8e8cc')
  ctx.fillStyle = g
  ctx.fill()
  ctx.save()
  ctx.clip()
  ctx.globalAlpha = 0.8
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.ellipse(0.1, -HALF_H * 0.45, 0.45, 0.06, -0.08, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  inked(ctx, shape, colors.light ?? '#e9ecff', 0.035)
}
