import { useEffect } from 'react'

/** Champ où la frappe a déjà sa place : on n'y touche pas */
function isEditable(el: Element | null): boolean {
  if (!el) return false
  if (el instanceof HTMLInputElement)
    return !['button', 'checkbox', 'radio', 'range'].includes(el.type)
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true
  return (el as HTMLElement).isContentEditable === true
}

/** Bouton ou lien : Espace et Entrée l'activent, ils ne partent pas dans la réponse */
function isActivable(el: Element | null): boolean {
  return !!el?.closest('button, a[href], [role="button"], [role="radio"], [role="tab"]')
}

/** Touches qui ramènent dans le champ : un caractère, les flèches de la liste, l'effacement */
const NAVIGATION_KEYS = new Set(['ArrowDown', 'ArrowUp', 'Backspace'])

/**
 * Pendant la devinette, on répond sans souris : une lettre tapée n'importe où sur la page
 * (après un clic sur « Passer », le volume ou la scène) part dans le champ de réponse, et le
 * lecteur YouTube, qui prend parfois le focus en démarrant, le rend aussitôt.
 */
export function useTypeToAnswer(active: boolean, getInput: () => HTMLInputElement | null) {
  useEffect(() => {
    if (!active) return

    const focusInput = () => {
      const input = getInput()
      if (!input || input.readOnly || document.activeElement === input) return
      input.focus()
      const end = input.value.length
      input.setSelectionRange?.(end, end)
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return
      const target = document.activeElement
      if (isEditable(target)) return
      // Un dialogue ouvert (réglages, signalement…) garde la main
      if (target?.closest('[role="dialog"], [role="alertdialog"]')) return
      const printable = event.key.length === 1
      if (!printable && !NAVIGATION_KEYS.has(event.key)) return
      if (event.key === ' ' && isActivable(target)) return
      // Le focus change pendant keydown : le caractère arrive dans le champ
      focusInput()
    }

    // Le lecteur YouTube (iframe) prend le focus : la page perd le clavier sans prévenir
    const onWindowBlur = () => {
      window.setTimeout(() => {
        if (document.activeElement instanceof HTMLIFrameElement) focusInput()
      }, 0)
    }

    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('blur', onWindowBlur)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('blur', onWindowBlur)
    }
  }, [active, getInput])
}
