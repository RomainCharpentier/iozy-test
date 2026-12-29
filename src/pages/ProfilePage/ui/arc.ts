/** Les couleurs d'un rang sur le bord avant du vinyle */
const PER_ROW = 7
/** Jusqu'où va un rang plein, en part du demi-disque */
const REACH = 0.906

/**
 * Où poser `count` pastilles sur le bord avant du vinyle : `x` et `y` en part du demi-disque
 * (0 = son centre), espacées également ; au-delà de sept, un rang de plus devant (`row`).
 * shortcut: au-delà de 14 couleurs les rangs sortent de la scène, passer alors à un défilement.
 */
export function arcPlaces(count: number): { x: number; y: number; row: number }[] {
  const perRow = Math.ceil(count / Math.ceil(count / PER_ROW))
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / perRow)
    const last = Math.min(perRow, count - row * perRow) - 1
    const spread = REACH * (last / (PER_ROW - 1))
    const x = last === 0 ? 0 : ((i % perRow) / last) * 2 * spread - spread
    return { x, y: Math.sqrt(1 - x * x), row }
  })
}
