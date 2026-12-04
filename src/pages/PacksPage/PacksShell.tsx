import styles from '@/pages/PacksPage/PacksShell.module.scss'
import { useEffect, useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { Library, ListMusic, ShieldAlert, Trash2, Users } from 'lucide-react'
import { useAccount } from '@/lib/account/GameAccount'
import { useCanEdit } from '@/hooks/useCanEdit'
import { loadBankSummary } from '@/services/bankService'
import { loadLinkIssues, loadPacks, loadTrash } from '@/services/packService'

export type PacksSection = 'packs' | 'bank' | 'health' | 'trash' | 'players'

interface Counts {
  packs?: number
  bank?: number
  health?: number
  trash?: number
  players?: number
}

/**
 * L'espace « Admin » (N-01, UX-06) : la bibliothèque des packs pour tous ; pour qui édite,
 * la banque entière, sa santé (A-08) et sa corbeille (A-09) dans une colonne à gauche ;
 * pour un compte admin, les joueurs en plus.
 */
export default function PacksShell({
  section,
  children,
}: {
  section: PacksSection
  children: ReactNode
}) {
  const canEdit = useCanEdit()
  const isAdmin = useAccount()?.admin === true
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
    settle(loadLinkIssues(), (list) => list.length, 'health')
    settle(loadTrash(), (list) => list.length, 'trash')
    return () => {
      cancelled = true
    }
  }, [canEdit, section])

  if (!canEdit) return <div className={styles.solo}>{children}</div>

  const items: { id: PacksSection; to: string; label: string; icon: typeof Library }[] = [
    { id: 'packs', to: '/packs', label: 'Tes packs', icon: Library },
    { id: 'bank', to: '/packs/banque', label: 'Toute la banque', icon: ListMusic },
    { id: 'health', to: '/packs/a-verifier', label: 'À vérifier', icon: ShieldAlert },
    { id: 'trash', to: '/packs/corbeille', label: 'Corbeille', icon: Trash2 },
    ...(isAdmin
      ? [{ id: 'players' as const, to: '/packs/joueurs', label: 'Joueurs', icon: Users }]
      : []),
  ]

  return (
    <div className={styles.shell}>
      <nav className={styles.side} aria-label="Rayons de l’admin">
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
            {counts[id] !== undefined && (
              <span
                className={`${styles.sideCount} ${id === 'health' && counts.health ? styles.sideCountWarn : ''}`}
              >
                {counts[id]}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
      <div className={styles.main}>{children}</div>
    </div>
  )
}
