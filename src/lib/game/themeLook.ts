import {
  Castle,
  Clapperboard,
  Disc3,
  Gamepad2,
  MonitorPlay,
  Moon,
  Music,
  Palette,
  Popcorn,
  Sparkles,
  Tag,
  Tv,
  type LucideIcon,
} from 'lucide-react'
import { parentOf } from '@/lib/game/subThemes'

export interface ThemeLook {
  /** Le décor peint de sa vignette (`public/decors/<decor>.webp`) */
  decor: string
  /** La partie du décor montrée sur sa tuile (`background-position`) : deux thèmes peuvent partager
   *  un décor sans se ressembler */
  focus?: string
  /** Son icône (jamais d'emoji dans l'interface, charte) */
  Icon: LucideIcon
  /** Son ton de la charte */
  tone: string
}

const THEME_LOOK: Record<string, ThemeLook> = {
  chansons: { decor: 'violet', focus: '50% 45%', Icon: Music, tone: 'var(--tone-violet)' },
  series: { decor: 'vert', focus: '0% 55%', Icon: Tv, tone: 'var(--tone-green)' },
  animes: { decor: 'aurore', focus: '50% 55%', Icon: Disc3, tone: 'var(--tone-pink)' },
  'animes-openings': { decor: 'rose', focus: '50% 40%', Icon: Sparkles, tone: 'var(--tone-pink)' },
  'animes-endings': { decor: 'cyan', focus: '60% 45%', Icon: Moon, tone: 'var(--tone-cyan)' },
  films: { decor: 'ambre', focus: '85% 30%', Icon: Clapperboard, tone: 'var(--tone-amber)' },
  jeux: { decor: 'cyan', focus: '0% 60%', Icon: Gamepad2, tone: 'var(--tone-cyan)' },
  disney: { decor: 'rose', focus: '100% 65%', Icon: Castle, tone: 'var(--tone-violet)' },
  'dessins-animes': { decor: 'ambre', focus: '20% 35%', Icon: Palette, tone: 'var(--tone-amber)' },
  'films-animes': { decor: 'vert', focus: '100% 40%', Icon: Popcorn, tone: 'var(--tone-green)' },
  youtubeurs: { decor: 'aurore', focus: '0% 60%', Icon: MonitorPlay, tone: 'var(--tone-pink)' },
}

/** Un thème ajouté dans l'éditeur, sans image à lui : une étiquette sur le studio */
const OTHER: ThemeLook = { decor: 'violet', Icon: Tag, tone: 'var(--iozy-text-dim)' }

/** L'image d'un thème (ou d'un sous-thème, qui prend celle de son thème) */
export const themeLookOf = (id: string): ThemeLook => THEME_LOOK[parentOf(id)] ?? OTHER
