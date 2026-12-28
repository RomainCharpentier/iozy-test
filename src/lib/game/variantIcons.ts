import { Eye, Gauge, Layers, Zap } from 'lucide-react'
import type { RoundVariant } from '@/lib/game/rules'

/** L'icône de chaque manche spéciale (salon, annonce) */
export const VARIANT_ICONS: Record<RoundVariant, typeof Layers> = {
  steps: Layers,
  image: Eye,
  flash: Zap,
  tempo: Gauge,
}
