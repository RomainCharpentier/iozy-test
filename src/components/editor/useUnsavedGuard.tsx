import { useEffect, useRef, useState, type ReactNode } from 'react'
import ConfirmDialog from '@/components/common/ConfirmDialog'

/**
 * Prévient avant de perdre une saisie : `guard(action)` demande d'abord si `dirty`, un lien de
 * l'app aussi, et le navigateur à la fermeture de l'onglet.
 * shortcut: le « Précédent » du navigateur ne se bloque pas sous BrowserRouter ; à couvrir par
 * `useBlocker` le jour où l'app passe à un data router.
 */
export function useUnsavedGuard(
  dirty: boolean,
  onAbandon?: () => void
): { guard: (action: () => void) => void; dialog: ReactNode } {
  const [pending, setPending] = useState<(() => void) | null>(null)
  const leavingRef = useRef(false)

  useEffect(() => {
    if (!dirty) return
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault()
    const onClick = (event: MouseEvent) => {
      if (leavingRef.current || event.ctrlKey || event.metaKey || event.shiftKey) return
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]')
      if (!link || link.target === '_blank' || link.getAttribute('href')?.startsWith('#')) return
      event.preventDefault()
      event.stopPropagation()
      setPending(() => () => {
        leavingRef.current = true
        link.click()
        leavingRef.current = false
      })
    }
    window.addEventListener('beforeunload', onUnload)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('beforeunload', onUnload)
      document.removeEventListener('click', onClick, true)
    }
  }, [dirty])

  return {
    guard: (action) => (dirty ? setPending(() => action) : action()),
    dialog: (
      <ConfirmDialog
        isOpen={pending !== null}
        title="Abandonner les modifications ?"
        message="Ce qui n’est pas enregistré sera perdu."
        confirmText="Abandonner"
        cancelText="Garder"
        onConfirm={() => {
          setPending(null)
          onAbandon?.()
          pending?.()
        }}
        onCancel={() => setPending(null)}
      />
    ),
  }
}
