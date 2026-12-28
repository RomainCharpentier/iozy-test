import { useRef } from 'react'

/**
 * Rend le focus à l'élément qui a ouvert une fenêtre Radix sans `Dialog.Trigger`
 * (sinon il part sur <body>). À étaler sur `Dialog.Content`.
 */
export function useReturnFocus() {
  const opener = useRef<Element | null>(null)
  return {
    onOpenAutoFocus: () => {
      opener.current = document.activeElement
    },
    onCloseAutoFocus: () => {
      if (opener.current instanceof HTMLElement) opener.current.focus()
    },
  }
}
