import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ConfirmDialog from '@/components/common/ConfirmDialog'

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

/**
 * En pleine partie, un lien de l'en-tête (Profil, Réglages, la marque) sort de la manche :
 * il demande d'abord. Le salon reste ouvert, la pastille « Revenir » y ramène.
 */
export default function LeaveGuard() {
  const navigate = useNavigate()
  const [target, setTarget] = useState<string | null>(null)

  useEffect(() => {
    // À la capture, avant le routeur : les liens de l'en-tête ne connaissent pas la partie
    const onClick = (event: MouseEvent) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return
      const link = (event.target as Element | null)?.closest?.('a[href]')
      if (!(link instanceof HTMLAnchorElement) || link.target === '_blank') return
      // Autre site, autre app (beforeunload demande déjà) ou ancre de la page
      if (link.origin !== window.location.origin || !link.pathname.startsWith(`${BASE}/`)) return
      if (link.pathname === window.location.pathname) return
      event.preventDefault()
      event.stopPropagation()
      setTarget(link.pathname.slice(BASE.length) + link.search)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])

  return (
    <ConfirmDialog
      isOpen={target !== null}
      title="Sortir de la partie ?"
      message="Les extraits continuent sans toi."
      confirmText="Sortir"
      cancelText="Rester"
      variant="warning"
      onConfirm={() => target && navigate(target)}
      onCancel={() => setTarget(null)}
    />
  )
}
