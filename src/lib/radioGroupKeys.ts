import type { KeyboardEvent } from 'react'

const NEXT = new Set(['ArrowRight', 'ArrowDown'])
const PREV = new Set(['ArrowLeft', 'ArrowUp'])

/**
 * Flèches dans un `role="radiogroup"` ou un `role="tablist"` (modèle ARIA) : à poser en `onKeyDown` sur le groupe.
 * Déplace le focus sur l'option voisine et la choisit (clic). Les options gardent
 * `tabIndex={checked ? 0 : -1}` pour n'offrir qu'un arrêt de tabulation.
 */
export function radioGroupKeys(e: KeyboardEvent<HTMLElement>) {
  const step = NEXT.has(e.key) ? 1 : PREV.has(e.key) ? -1 : 0
  const isEdge = e.key === 'Home' || e.key === 'End'
  if (!step && !isEdge) return
  const radios = Array.from(
    e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]:not([disabled]), [role="tab"]')
  )
  if (!radios.length) return
  const current = radios.indexOf(document.activeElement as HTMLElement)
  const target =
    e.key === 'Home'
      ? 0
      : e.key === 'End'
        ? radios.length - 1
        : (Math.max(current, 0) + step + radios.length) % radios.length
  e.preventDefault()
  radios[target].focus()
  radios[target].click()
}
