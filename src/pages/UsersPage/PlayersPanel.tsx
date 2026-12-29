import styles from '@/pages/UsersPage/PlayersPanel.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useState } from 'react'
import { Search, Users } from 'lucide-react'
import EmptyState from '@/components/common/EmptyState'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import AccountSheet from '@/pages/UsersPage/AccountSheet'
import { errorText, lastSeen, matches } from '@/pages/UsersPage/accounts'
import { useAccount } from '@/lib/account/GameAccount'
import { loadAccounts, ROLE_LABELS, type AdminAccount } from '@/services/adminService'

const FILTERS: { label: string; keep: (a: AdminAccount) => boolean }[] = [
  { label: 'Tous', keep: () => true },
  { label: 'Joueurs', keep: (a) => a.role === 'joueur' },
  { label: 'Éditeurs', keep: (a) => a.role === 'editeur' },
  { label: 'Admins', keep: (a) => a.role === 'admin' },
  { label: 'Bannis', keep: (a) => a.ban !== null },
]

/** Les joueurs (comptes admin seulement) : la liste, cherchée et filtrée, et la fiche à droite. */
export default function PlayersPanel() {
  const me = useAccount()
  const [accounts, setAccounts] = useState<AdminAccount[] | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [filter, setFilter] = useState(FILTERS[0])
  const [query, setQuery] = useState('')
  // Bureau : la fiche suit la liste. Téléphone : elle prend sa place, quand on ouvre un compte
  const [openId, setOpenId] = useState<string | null>(null)

  useEffect(() => {
    loadAccounts()
      .then(setAccounts)
      .catch((error) => setFailed(errorText(error, 'Impossible de charger les joueurs.')))
  }, [])

  if (failed)
    return (
      <p role="alert" className={styles.error}>
        {failed}
      </p>
    )
  if (accounts === null)
    return (
      <p role="status" className={styles.loading}>
        Chargement…
      </p>
    )

  const shown = accounts.filter((a) => filter.keep(a) && matches(a.pseudo, query))
  const current = accounts.find((a) => a.id === openId) ?? shown[0]

  return (
    <div className={styles.page} data-open={openId !== null || undefined}>
      <section className={`${styles.panel} ${styles.listPanel}`}>
        <header className={styles.head}>
          <h1 className={styles.title}>Utilisateurs</h1>
          <label className={styles.search}>
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              className={ds.input}
              placeholder="Pseudo"
              aria-label="Chercher un pseudo"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </header>
        <div className={styles.filters} role="group" aria-label="Filtrer les comptes">
          {FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              className={`${ds.chip} ${f === filter ? ds.chipActive : ''}`}
              aria-pressed={f === filter}
              onClick={() => setFilter(f)}
            >
              {f.label} <small>{accounts.filter(f.keep).length}</small>
            </button>
          ))}
        </div>
        {shown.length === 0 ? (
          <EmptyState icon={Users} title="Aucun compte" />
        ) : (
          <ul className={styles.list} aria-label="Comptes">
            {shown.map((account) => (
              <li key={account.id}>
                <button
                  type="button"
                  className={styles.row}
                  data-testid={`player-${account.pseudo}`}
                  aria-current={account === current || undefined}
                  onClick={() => setOpenId(account.id)}
                >
                  <PlayerAvatar look={account.look} pose="happy" className={styles.face} />
                  <span className={styles.name}>
                    <b>
                      {account.pseudo}
                      {me?.pseudo === account.pseudo && <small> toi</small>}
                    </b>
                    <small>
                      {account.sessions === 0
                        ? 'Déconnecté'
                        : `Connecté sur ${account.sessions} appareil${account.sessions > 1 ? 's' : ''}`}
                    </small>
                  </span>
                  <span className={styles.role} data-role={account.role}>
                    {ROLE_LABELS[account.role]}
                  </span>
                  <span className={styles.level}>Niveau {account.level}</span>
                  <Seen account={account} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {current && (
        <AccountSheet
          key={current.id}
          account={current}
          isMe={me?.pseudo === current.pseudo}
          opened={openId !== null}
          onChange={(next) =>
            setAccounts((list) => (list ?? []).map((a) => (a.id === next.id ? next : a)))
          }
          onRemoved={() => {
            setAccounts((list) => (list ?? []).filter((a) => a.id !== current.id))
            setOpenId(null)
          }}
          onClose={() => setOpenId(null)}
        />
      )}
    </div>
  )
}

/** La dernière colonne : ce qui prive le compte de quelque chose, sinon sa dernière venue */
function Seen({ account }: { account: AdminAccount }) {
  const { text, alert } = lastSeen(account)
  return (
    <span className={styles.seen} data-alert={alert || undefined}>
      {text}
    </span>
  )
}
