import styles from '@/pages/PacksPage/PacksShell.module.scss'
import { useEffect, useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { Library, ListMusic } from 'lucide-react'
import { useCanEdit } from '@/hooks/useCanEdit'
import { loadBankSummary } from '@/services/bankService'
import { loadPacks } from '@/services/packService'

export type PacksSection = 'packs' | 'bank'

interface Counts {
  packs?: number
  bank?: number
}

/**
 * L'onglet « Éditeur » (N-01, UX-06) : la bibliothèque modifiable, les packs et tous les
 * extraits, dans une colonne à gauche. Sans droit d'édition, la bibliothèque seule.
 */
export default function PacksShell({
  section,
  children,
}: {
  section: PacksSection
  children: ReactNode
}) {
  const canEdit = useCanEdit()
  const [counts, setCounts] = useState<Counts>({})

  useEffect(() => {
    if (!canEdit) return
    let cancelled = false
    const settle = <T,>(promise: Promise<T>, pick: (value: T) => number, key: keyof Counts) =>
      promise
        .then((value) => !cancelled && setCounts((c) => ({ ...c, [key]: pick(value) })))
        .catch(() => {})
    settle(loadPacks(), (list) => list.length, 'packs')
    settle(loadBankSummary(), (summary) => summary?.total ?? 0, 'bank')
    return () => {
      cancelled = true
    }
  }, [canEdit, section])

  if (!canEdit) return <div className={styles.solo}>{children}</div>

  const items: { id: PacksSection; to: string; label: string; icon: typeof Library }[] = [
    { id: 'packs', to: '/packs', label: 'Les packs', icon: Library },
    { id: 'bank', to: '/packs/banque', label: 'Tous les extraits', icon: ListMusic },
  ]

  return (
    <div className={styles.shell}>
      <nav className={styles.side} aria-label="Rayons de l’éditeur">
        {items.map(({ id, to, label, icon: Icon }) => (
          <NavLink
            key={id}
            to={to}
            end
            className={`${styles.sideLink} ${section === id ? styles.sideLinkActive : ''}`}
            aria-current={section === id ? 'page' : undefined}
          >
            <Icon size={16} aria-hidden="true" />
            <span className={styles.sideLabel}>{label}</span>
            {counts[id] !== undefined && <span className={styles.sideCount}>{counts[id]}</span>}
          </NavLink>
        ))}
      </nav>
      <div className={styles.main}>{children}</div>
    </div>
  )
}
