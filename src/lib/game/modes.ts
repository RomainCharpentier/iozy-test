import type { Category } from '@/types'
import { fieldKindFor } from '@/lib/questionFields'
import { VARIANTS, type GameRules } from './rules'
import { parentOf } from './subThemes'

/** Les six jeux du salon : des raccourcis vers les règles, rien que le serveur ne connaisse */
export type GameModeId = 'classic' | 'speed' | 'survival' | 'choices' | 'artists' | 'frenzy'

export interface GameModeInfo {
  id: GameModeId
  name: string
  /** Sa règle en quelques mots, sous son nom */
  rule: string
  /** Décor peint de sa carte et de la scène */
  decor: string
  /** Le personnage qui le représente : avatar et tenue */
  chibi: { avatar: string; outfit: string }
}

export const GAME_MODES: GameModeInfo[] = [
  {
    id: 'classic',
    name: 'Classique',
    rule: 'Titre à écrire, 1 point',
    decor: 'violet',
    chibi: { avatar: 'groove', outfit: 'street' },
  },
  {
    id: 'speed',
    name: 'Rapidité',
    rule: 'Plus vite, plus de points',
    decor: 'cyan',
    chibi: { avatar: 'pulsar', outfit: 'ninja' },
  },
  {
    id: 'survival',
    name: 'Survie',
    rule: '3 vies, dernier debout',
    decor: 'aurore',
    chibi: { avatar: 'orbit-7', outfit: 'mecha' },
  },
  {
    id: 'choices',
    name: 'Quatre choix',
    rule: '4 titres, 1 essai',
    decor: 'ambre',
    chibi: { avatar: 'miso', outfit: 'detective' },
  },
  {
    id: 'artists',
    name: 'Artistes',
    rule: 'Titre et artiste',
    decor: 'vert',
    chibi: { avatar: 'diva', outfit: 'cabaret' },
  },
  {
    id: 'frenzy',
    name: 'Folie',
    rule: 'Vitesse, image, éclair',
    decor: 'rose',
    chibi: { avatar: 'riff', outfit: 'glam' },
  },
]

/** Le jeu que ces règles décrivent ; `rules` déjà passées par `rulesWithTeams` */
export function modeOf(rules: GameRules): GameModeInfo {
  const id: GameModeId = rules.survival
    ? 'survival'
    : rules.choices
      ? 'choices'
      : rules.artists
        ? 'artists'
        : rules.specials === 'often' && rules.variants.length > 0
          ? 'frenzy'
          : rules.mode
  return GAME_MODES.find((mode) => mode.id === id) ?? GAME_MODES[0]
}

/** Passer à un jeu : ce qui le définit change, le reste (indice, aide, essais, « Le dernier
 *  choisit ») garde le choix de l'hôte */
export function withMode(rules: GameRules, id: GameModeId): GameRules {
  return {
    ...rules,
    mode: id === 'speed' ? 'speed' : 'classic',
    survival: id === 'survival',
    choices: id === 'choices',
    artists: id === 'artists',
    specials: id === 'frenzy' ? 'often' : 'never',
    variants: id === 'frenzy' ? VARIANTS : rules.variants,
  }
}

/** Un thème de chansons, le seul genre du jeu « Artistes » (même lecture que le serveur) */
export const isSongTheme = (id: Category) => fieldKindFor([parentOf(id)]) === 'song'
