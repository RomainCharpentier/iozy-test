import styles from '@/pages/UsersPage/PlayersPanel.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { KeyRound, LogOut, Pencil, Trash2, Users, X } from 'lucide-react'
import SectionHeader from '@/components/common/SectionHeader'
import EmptyState from '@/components/common/EmptyState'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import { useAccount } from '@/lib/account/GameAccount'
import { PASSWORD_MIN, PSEUDO_MAX } from '@/services/accountService'
import {
  deleteAccount,
  loadAccounts,
  logoutAccountEverywhere,
  renameAccount,
  resetAccountPassword,
  setAccountRole,
  ROLE_LABELS,
  type AccountRole,
  type AdminAccount,
} from '@/services/adminService'

const ROLE_ORDER: AccountRole[] = ['joueur', 'editeur', 'admin']

type Editing = { id: string; field: 'pseudo' | 'password' } | null

const errorText = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback

const dateFormat = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

/**
 * Les joueurs (comptes admin seulement) : renommer, choisir le rôle (joueur, éditeur qui gère
 * la banque de sons, admin qui gère aussi les joueurs), donner un
 * nouveau mot de passe (le joueur est déconnecté partout), déconnecter, supprimer. Le
 * serveur refuse qu'un admin retire son propre rôle ou supprime son propre compte.
 */
export default function PlayersPanel() {
  const me = useAccount()
  const [accounts, setAccounts] = useState<AdminAccount[] | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [editing, setEditing] = useState<Editing>(null)
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState<AdminAccount | null>(null)

  useEffect(() => {
    loadAccounts()
      .then(setAccounts)
      .catch((error) => setFailed(errorText(error, 'Impossible de charger les joueurs.')))
  }, [])

  const replace = (next: AdminAccount) =>
    setAccounts((list) => (list ?? []).map((a) => (a.id === next.id ? next : a)))

  const run = async (action: () => Promise<AdminAccount | void>, success: string) => {
    setBusy(true)
    try {
      const next = await action()
      if (next) replace(next)
      toast.success(success)
      return true
    } catch (error) {
      toast.error(errorText(error, 'Action impossible pour l’instant.'))
      return false
    } finally {
      setBusy(false)
    }
  }

  const open = (account: AdminAccount, field: 'pseudo' | 'password') => {
    setEditing({ id: account.id, field })
    setValue(field === 'pseudo' ? account.pseudo : '')
  }

  const submit = async (event: FormEvent, account: AdminAccount) => {
    event.preventDefault()
    if (!editing) return
    if (editing.field === 'password' && value.length < PASSWORD_MIN) {
      toast.error(`Au moins ${PASSWORD_MIN} caractères.`)
      return
    }
    const ok =
      editing.field === 'pseudo'
        ? await run(() => renameAccount(account.id, value), `Renommé en « ${value.trim()} ».`)
        : await run(
            () => resetAccountPassword(account.id, value),
            `Nouveau mot de passe pour ${account.pseudo} : déconnecté partout.`
          )
    if (ok) {
      setEditing(null)
      setValue('')
    }
  }

  const remove = async () => {
    const account = deleting
    setDeleting(null)
    if (!account) return
    const ok = await run(
      () => deleteAccount(account.id),
      `Le compte de ${account.pseudo} est supprimé.`
    )
    if (ok) setAccounts((list) => (list ?? []).filter((a) => a.id !== account.id))
  }

  const total = accounts?.length ?? 0
  const admins = accounts?.filter((a) => a.role === 'admin').length ?? 0
  const editors = accounts?.filter((a) => a.role === 'editeur').length ?? 0

  return (
    <>
      <SectionHeader
        level={1}
        title="Utilisateurs"
        subtitle={
          accounts
            ? `${total} compte${total > 1 ? 's' : ''} : ${admins} admin${admins > 1 ? 's' : ''}, ${editors} éditeur${editors > 1 ? 's' : ''}. Un éditeur gère la banque de sons ; un admin aussi, plus les joueurs, avec toutes les pièces de décor.`
            : 'Les comptes du jeu.'
        }
      />
      {failed ? (
        <p role="alert" className={styles.error}>
          {failed}
        </p>
      ) : accounts === null ? (
        <p role="status" className={styles.loading}>
          Chargement…
        </p>
      ) : accounts.length === 0 ? (
        <EmptyState icon={Users} title="Aucun compte pour l’instant" />
      ) : (
        <ul className={styles.list} aria-label="Comptes">
          {accounts.map((account) => {
            const isMe = me?.pseudo === account.pseudo
            const edit = editing?.id === account.id ? editing.field : null
            return (
              <li key={account.id} className={styles.row} data-testid={`player-${account.pseudo}`}>
                <div className={styles.main}>
                  <span className={styles.text}>
                    <span className={styles.pseudo}>
                      {account.pseudo}
                      {account.role !== 'joueur' && (
                        <span className={styles.badge} data-role={account.role}>
                          {ROLE_LABELS[account.role]}
                        </span>
                      )}
                      {isMe && <span className={styles.me}>toi</span>}
                    </span>
                    <span className={styles.meta}>
                      Niveau {account.level} · {account.games} partie{account.games > 1 ? 's' : ''}{' '}
                      · {account.wins} victoire{account.wins > 1 ? 's' : ''} · inscrit le{' '}
                      {dateFormat.format(new Date(account.createdAt))} ·{' '}
                      {account.sessions === 0
                        ? 'déconnecté'
                        : `connecté sur ${account.sessions} appareil${account.sessions > 1 ? 's' : ''}`}
                    </span>
                  </span>
                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={`${ds.btn} ${ds.btnTertiary} ${styles.icon}`}
                      aria-label={`Renommer ${account.pseudo}`}
                      title="Renommer"
                      onClick={() => open(account, 'pseudo')}
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={`${ds.btn} ${ds.btnTertiary} ${styles.icon}`}
                      aria-label={`Nouveau mot de passe pour ${account.pseudo}`}
                      title="Nouveau mot de passe"
                      onClick={() => open(account, 'password')}
                    >
                      <KeyRound size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={`${ds.btn} ${ds.btnTertiary} ${styles.icon}`}
                      aria-label={`Déconnecter ${account.pseudo} partout`}
                      title="Déconnecter partout"
                      disabled={busy || account.sessions === 0}
                      onClick={() =>
                        void run(
                          () => logoutAccountEverywhere(account.id),
                          `${account.pseudo} est déconnecté partout.`
                        )
                      }
                    >
                      <LogOut size={16} aria-hidden="true" />
                    </button>
                    <select
                      className={`${ds.input} ${styles.role}`}
                      aria-label={`Rôle de ${account.pseudo}`}
                      value={account.role}
                      disabled={busy || (account.role === 'admin' && (isMe || account.adminByEnv))}
                      title={
                        account.adminByEnv
                          ? 'Admin par la configuration du serveur'
                          : isMe && account.role === 'admin'
                            ? 'Tu ne peux pas retirer ton propre rôle'
                            : 'Rôle'
                      }
                      onChange={(e) => {
                        const role = e.target.value as AccountRole
                        void run(
                          () => setAccountRole(account.id, role),
                          `${account.pseudo} : ${ROLE_LABELS[role].toLowerCase()}.`
                        )
                      }}
                    >
                      {ROLE_ORDER.map((role) => (
                        <option key={role} value={role}>
                          {ROLE_LABELS[role]}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className={`${ds.btn} ${ds.btnTertiary} ${styles.icon} ${styles.danger}`}
                      aria-label={`Supprimer le compte de ${account.pseudo}`}
                      title={isMe ? 'Pas ton propre compte' : 'Supprimer le compte'}
                      disabled={busy || isMe}
                      onClick={() => setDeleting(account)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {edit && (
                  <form className={styles.edit} onSubmit={(e) => void submit(e, account)}>
                    <label className={styles.editLabel} htmlFor={`edit-${account.id}`}>
                      {edit === 'pseudo' ? 'Nouveau pseudo' : 'Nouveau mot de passe'}
                    </label>
                    <input
                      id={`edit-${account.id}`}
                      className={ds.input}
                      type={edit === 'password' ? 'password' : 'text'}
                      autoComplete={edit === 'password' ? 'new-password' : 'off'}
                      maxLength={edit === 'pseudo' ? PSEUDO_MAX : undefined}
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      autoFocus
                    />
                    <button type="submit" className={`${ds.btn} ${ds.btnPrimary}`} disabled={busy}>
                      Enregistrer
                    </button>
                    <button
                      type="button"
                      className={`${ds.btn} ${ds.btnTertiary} ${styles.icon}`}
                      aria-label="Annuler"
                      title="Annuler"
                      onClick={() => setEditing(null)}
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                    {edit === 'password' && (
                      <p className={styles.editHint}>
                        Au moins {PASSWORD_MIN} caractères. Transmets-le au joueur toi-même : il
                        sera déconnecté de tous ses appareils.
                      </p>
                    )}
                  </form>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <ConfirmDialog
        isOpen={deleting !== null}
        title="Supprimer ce compte ?"
        message={`Le compte de ${deleting?.pseudo ?? ''}, son niveau, ses succès et son avatar disparaissent. Ses parties passées restent dans les soirées. C’est définitif.`}
        confirmText="Supprimer"
        cancelText="Annuler"
        variant="danger"
        onConfirm={() => void remove()}
        onCancel={() => setDeleting(null)}
      />
    </>
  )
}
