import page from '@/pages/ProfilePage/ui/PlayerPage.module.scss'
import styles from '@/pages/EditorPage/ProposalsPage.module.scss'
import { useProposalCount } from '@/lib/bank/proposalCount'

const TABS = [
  { to: '/editeur', label: 'Extraits' },
  { to: '/editeur/propositions', label: 'Propositions' },
]

/** Les deux côtés de l'éditeur ; `onGo` : l'éditeur retient d'abord une saisie en cours */
export default function EditorTabs({
  current,
  onGo,
}: {
  current: string
  onGo: (to: string) => void
}) {
  const waiting = useProposalCount()
  return (
    <nav className={`${page.seg} ${styles.tabs}`} aria-label="Éditeur">
      {TABS.map(({ to, label }) => (
        <button
          key={to}
          type="button"
          aria-pressed={to === current}
          onClick={() => to !== current && onGo(to)}
        >
          {label}
          {to === '/editeur/propositions' && waiting > 0 && (
            <span className={styles.badge}>{waiting}</span>
          )}
        </button>
      ))}
    </nav>
  )
}
