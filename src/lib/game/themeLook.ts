import {
  Castle,
  Clapperboard,
  Crown,
  Disc3,
  Drama,
  Flame,
  Gamepad2,
  Ghost,
  Guitar,
  Headphones,
  Heart,
  Laugh,
  Mic,
  MonitorPlay,
  Moon,
  Music,
  Palette,
  PartyPopper,
  Popcorn,
  Rocket,
  Snowflake,
  Sparkles,
  Star,
  Swords,
  Tag,
  Trophy,
  Tv,
  type LucideIcon,
} from 'lucide-react'
import { parentOf } from '@/lib/game/subThemes'
import type { CategoryInfo } from '@/types'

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

/** Les icônes au choix, par la clé enregistrée avec le thème (elle ne change plus) */
export const THEME_ICONS: Record<string, { name: string; Icon: LucideIcon }> = {
  tag: { name: 'Étiquette', Icon: Tag },
  music: { name: 'Note', Icon: Music },
  mic: { name: 'Micro', Icon: Mic },
  guitar: { name: 'Guitare', Icon: Guitar },
  headphones: { name: 'Casque', Icon: Headphones },
  disc: { name: 'Disque', Icon: Disc3 },
  tv: { name: 'Télé', Icon: Tv },
  clap: { name: 'Clap', Icon: Clapperboard },
  popcorn: { name: 'Pop-corn', Icon: Popcorn },
  video: { name: 'Vidéo', Icon: MonitorPlay },
  drama: { name: 'Théâtre', Icon: Drama },
  gamepad: { name: 'Manette', Icon: Gamepad2 },
  swords: { name: 'Épées', Icon: Swords },
  trophy: { name: 'Trophée', Icon: Trophy },
  castle: { name: 'Château', Icon: Castle },
  palette: { name: 'Palette', Icon: Palette },
  sparkles: { name: 'Étincelles', Icon: Sparkles },
  star: { name: 'Étoile', Icon: Star },
  moon: { name: 'Lune', Icon: Moon },
  heart: { name: 'Cœur', Icon: Heart },
  flame: { name: 'Flamme', Icon: Flame },
  crown: { name: 'Couronne', Icon: Crown },
  ghost: { name: 'Fantôme', Icon: Ghost },
  rocket: { name: 'Fusée', Icon: Rocket },
  snow: { name: 'Flocon', Icon: Snowflake },
  laugh: { name: 'Rire', Icon: Laugh },
  party: { name: 'Fête', Icon: PartyPopper },
}

/** Les tons au choix, chacun avec son décor. Mêmes clés que le serveur (`categoryRepository`) */
export const THEME_TONES: Record<string, { name: string; tone: string; decor: string }> = {
  pink: { name: 'Rose', tone: 'var(--tone-pink)', decor: 'rose' },
  violet: { name: 'Violet', tone: 'var(--tone-violet)', decor: 'violet' },
  cyan: { name: 'Cyan', tone: 'var(--tone-cyan)', decor: 'cyan' },
  green: { name: 'Vert', tone: 'var(--tone-green)', decor: 'vert' },
  amber: { name: 'Ambre', tone: 'var(--tone-amber)', decor: 'ambre' },
}

/** Ce qui a été choisi dans la fenêtre des thèmes, relu avec eux (`loadCategories`) */
let chosen = new Map<string, Pick<CategoryInfo, 'icon' | 'tone'>>()
export function setThemeLooks(infos: CategoryInfo[]) {
  chosen = new Map(infos.map(({ id, icon, tone }) => [id, { icon, tone }]))
}

/** L'image d'un thème (ou d'un sous-thème, qui prend celle de son thème) */
export function themeLookOf(id: string): ThemeLook {
  const theme = parentOf(id)
  const look = THEME_LOOK[theme] ?? OTHER
  const { icon = '', tone = '' } = chosen.get(theme) ?? {}
  const color = THEME_TONES[tone]
  return {
    ...look,
    Icon: THEME_ICONS[icon]?.Icon ?? look.Icon,
    // Son ton d'origine garde son décor d'origine
    ...(color && color.tone !== look.tone
      ? { tone: color.tone, decor: color.decor, focus: undefined }
      : {}),
  }
}
