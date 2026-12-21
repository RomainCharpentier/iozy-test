import {
  Castle,
  Clapperboard,
  Disc3,
  Gamepad2,
  Moon,
  Music,
  Palette,
  Sparkles,
  Tag,
  Tv,
  type LucideIcon,
} from 'lucide-react'
import { parentOf } from '@/lib/game/subThemes'

export interface ThemeLook {
  /** Le décor peint de sa vignette (`public/decors/<decor>.webp`) */
  decor: string
  /** Son icône (jamais d'emoji dans l'interface, charte) */
  Icon: LucideIcon
  /** Son ton de la charte */
  tone: string
}

const THEME_LOOK: Record<string, ThemeLook> = {
  chansons: { decor: 'violet', Icon: Music, tone: 'var(--tone-violet)' },
  series: { decor: 'vert', Icon: Tv, tone: 'var(--tone-green)' },
  animes: { decor: 'aurore', Icon: Disc3, tone: 'var(--tone-pink)' },
  'animes-openings': { decor: 'rose', Icon: Sparkles, tone: 'var(--tone-pink)' },
  'animes-endings': { decor: 'cyan', Icon: Moon, tone: 'var(--tone-cyan)' },
  films: { decor: 'ambre', Icon: Clapperboard, tone: 'var(--tone-amber)' },
  jeux: { decor: 'cyan', Icon: Gamepad2, tone: 'var(--tone-cyan)' },
  disney: { decor: 'rose', Icon: Castle, tone: 'var(--tone-violet)' },
  'dessins-animes': { decor: 'ambre', Icon: Palette, tone: 'var(--tone-amber)' },
}

/** Un thème ajouté dans l'éditeur, sans image à lui : une étiquette sur le studio */
const OTHER: ThemeLook = { decor: 'violet', Icon: Tag, tone: 'var(--iozy-text-dim)' }

/** L'image d'un thème (ou d'un sous-thème, qui prend celle de son thème) */
export const themeLookOf = (id: string): ThemeLook => THEME_LOOK[parentOf(id)] ?? OTHER
