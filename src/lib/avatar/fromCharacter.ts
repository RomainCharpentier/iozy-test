// Le jeu raisonne avec les expressions du personnage 2D ; le chibi n'en dessine que trois
// (docs/avatar-chibi/CHARTE-AVATARS.md) : chaque expression prend la plus proche.
import type { Expression } from '@/components/character/parts'
import type { Pose } from '@/lib/avatar/manifest'

const POSE_OF: Record<Expression, Pose> = {
  neutre: 'neutral',
  malice: 'neutral', // « Réponse envoyée » : rien n'est encore jugé
  joie: 'happy',
  triste: 'sad',
  surpris: 'sad', // rien tapé au reveal
}

export function chibiPoseOf(expression: Expression = 'neutre'): Pose {
  return POSE_OF[expression]
}
