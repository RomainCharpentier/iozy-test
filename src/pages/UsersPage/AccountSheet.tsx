import styles from '@/pages/UsersPage/PlayersPanel.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Ban,
  ChevronRight,
  Gift,
  KeyRound,
  LogOut,
  MessageCircle,
  Pencil,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import Scene from '@/components/common/Scene'
import { errorText } from '@/pages/UsersPage/accounts'
import { chibiOf } from '@/lib/avatar/player'
import { radioGroupKeys } from '@/lib/radioGroupKeys'
import { PASSWORD_MIN, PSEUDO_MAX } from '@/services/accountService'
import {
  banAccount,
  deleteAccount,
  givePack,
  logoutAccountEverywhere,
  renameAccount,
  resetAccountPassword,
  setAccountChat,
  setAccountRole,
  unbanAccount,
  ROLE_LABELS,
  type AccountRole,
  type AdminAccount,
  type BanDays,
} from '@/services/adminService'

const ROLE_ORDER: AccountRole[] = ['joueur', 'editeur', 'admin']
const BANS: { days: BanDays; label: string; detail: string }[] = [
  { days: 1, label: '1 jour', detail: 'pendant un jour' },
  { days: 7, label: '7 jours', detail: 'pendant sept jours' },
  { days: null, label: 'Toujours', detail: 'pour toujours' },
]

const longDate = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { dateStyle: 'long' })

interface AccountSheetProps {
  account: AdminAccount
  isMe: boolean
  /** Ouverte par un clic : au téléphone, elle a pris la place de la liste */
  opened: boolean
  onChange: (next: AdminAccount) => void
  onRemoved: () => void
  onClose: () => void
}

/**
 * La fiche d'un compte : le serveur refuse qu'un admin se retire son rôle, se bannisse ou se
 * supprime, et qu'un admin d'office perde le sien.
 */
export default function AccountSheet({
  account,
  isMe,
  opened,
  onChange,
  onRemoved,
  onClose,
}: AccountSheetProps) {
  const [open, setOpen] = useState<'pseudo' | 'password' | 'ban' | null>(null)
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<(typeof BANS)[number] | 'delete' | null>(null)
  const sheetRef = useRef<HTMLElement>(null)
  const backRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    // La ligne cliquée vient de disparaître (téléphone) : le focus suit
    if (opened && backRef.current?.offsetParent) {
      backRef.current.focus()
      sheetRef.current?.scrollIntoView({ block: 'nearest' })
    }
  }, [opened])

  const run = async (action: () => Promise<AdminAccount | void>, success: string) => {
    setBusy(true)
    try {
      const next = await action()
      if (next) onChange(next)
      toast.success(success)
      return true
    } catch (error) {
      toast.error(errorText(error, 'Action impossible pour l’instant.'))
      return false
    } finally {
      setBusy(false)
    }
  }

  const toggle = (what: 'pseudo' | 'password' | 'ban') => {
    setOpen(open === what ? null : what)
    setValue(what === 'pseudo' ? account.pseudo : '')
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (open === 'password' && value.length < PASSWORD_MIN) {
      toast.error(`Au moins ${PASSWORD_MIN} caractères.`)
      return
    }
    const ok =
      open === 'pseudo'
        ? await run(() => renameAccount(account.id, value), `Renommé en « ${value.trim()} ».`)
        : await run(
            () => resetAccountPassword(account.id, value),
            `Nouveau mot de passe pour ${account.pseudo} : déconnecté partout.`
          )
    if (ok) {
      setOpen(null)
      setValue('')
    }
  }

  const confirmed = async () => {
    const what = confirm
    setConfirm(null)
    if (what === 'delete') {
      const done = await run(
        () => deleteAccount(account.id),
        `Le compte de ${account.pseudo} est supprimé.`
      )
      if (done) onRemoved()
    } else if (what) {
      const done = await run(
        () => banAccount(account.id, what.days),
        `${account.pseudo} est banni ${what.detail}.`
      )
      if (done) setOpen(null)
    }
  }

  const isPassword = open === 'password'
  const editor = (
    <form className={styles.edit} onSubmit={(e) => void submit(e)}>
      <input
        className={ds.input}
        type={isPassword ? 'password' : 'text'}
        aria-label={isPassword ? 'Nouveau mot de passe' : 'Nouveau pseudo'}
        placeholder={isPassword ? `${PASSWORD_MIN} caractères au moins` : undefined}
        autoComplete={isPassword ? 'new-password' : 'off'}
        maxLength={isPassword ? undefined : PSEUDO_MAX}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        autoFocus
      />
      <button type="submit" className={`${ds.btn} ${ds.btnPrimary}`} disabled={busy}>
        Enregistrer
      </button>
    </form>
  )
  const lockedRole = account.role === 'admin' && (isMe || account.adminByEnv)

  return (
    <aside
      ref={sheetRef}
      className={`${styles.panel} ${styles.sheet}`}
      aria-label={`Compte de ${account.pseudo}`}
      data-testid="account-sheet"
    >
      <button
        ref={backRef}
        type="button"
        className={`${ds.btn} ${ds.btnTertiary} ${styles.back}`}
        onClick={onClose}
      >
        <ArrowLeft size={18} aria-hidden="true" /> Utilisateurs
      </button>
      <Scene
        className={styles.scene}
        bg={account.look.bg}
        figures={[{ id: account.id, look: chibiOf(account.look) }]}
      >
        <div className={styles.who}>
          <h2>{account.pseudo}</h2>
          <small>Inscrit le {longDate(account.createdAt)}</small>
        </div>
      </Scene>
      <dl className={styles.stats}>
        {[
          ['niveau', account.level],
          [account.games > 1 ? 'parties' : 'partie', account.games],
          [account.wins > 1 ? 'victoires' : 'victoire', account.wins],
        ].map(([label, n]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{n}</dd>
          </div>
        ))}
      </dl>
      <div
        className={styles.segments}
        role="radiogroup"
        aria-label={`Rôle de ${account.pseudo}`}
        title={
          account.adminByEnv
            ? 'Admin par la configuration du serveur'
            : lockedRole
              ? 'Tu ne peux pas retirer ton propre rôle'
              : undefined
        }
        onKeyDown={radioGroupKeys}
      >
        {ROLE_ORDER.map((role) => (
          <button
            key={role}
            type="button"
            role="radio"
            aria-checked={account.role === role}
            tabIndex={account.role === role ? 0 : -1}
            disabled={busy || (lockedRole && role !== 'admin')}
            onClick={() => {
              if (role === account.role) return
              void run(
                () => setAccountRole(account.id, role),
                `${account.pseudo} : ${ROLE_LABELS[role].toLowerCase()}.`
              )
            }}
          >
            {ROLE_LABELS[role]}
          </button>
        ))}
      </div>
      <div className={styles.options}>
        <Option
          icon={Pencil}
          label="Pseudo"
          expanded={open === 'pseudo'}
          onClick={() => toggle('pseudo')}
        />
        {open === 'pseudo' && editor}
        <Option
          icon={KeyRound}
          label="Mot de passe"
          expanded={isPassword}
          onClick={() => toggle('password')}
        />
        {isPassword && editor}
        <Option
          icon={Gift}
          label="Offrir un paquet"
          detail={account.packs > 0 && `${account.packs} à ouvrir`}
          disabled={busy}
          onClick={() =>
            void run(() => givePack(account.id), `Un paquet offert à ${account.pseudo}.`)
          }
        />
        <Option
          icon={LogOut}
          label="Déconnecter partout"
          disabled={busy || account.sessions === 0}
          onClick={() =>
            void run(
              () => logoutAccountEverywhere(account.id),
              `${account.pseudo} est déconnecté partout.`
            )
          }
        />
      </div>
      <div className={styles.options}>
        <button
          type="button"
          role="switch"
          aria-checked={account.chat}
          disabled={busy}
          onClick={() =>
            void run(
              () => setAccountChat(account.id, !account.chat),
              account.chat
                ? `Chat coupé pour ${account.pseudo}.`
                : `Chat rendu à ${account.pseudo}.`
            )
          }
        >
          <MessageCircle size={18} aria-hidden="true" />
          <b>Chat</b>
          <span className={styles.toggle} aria-hidden="true" />
        </button>
        {account.ban ? (
          <Option
            icon={Ban}
            label="Lever le bannissement"
            detail={account.ban.until ? `jusqu’au ${longDate(account.ban.until)}` : 'pour toujours'}
            disabled={busy}
            onClick={() =>
              void run(() => unbanAccount(account.id), `${account.pseudo} n’est plus banni.`)
            }
          />
        ) : (
          <Option
            icon={Ban}
            label="Bannir"
            detail="1 jour, 7 jours, toujours"
            danger
            expanded={open === 'ban'}
            disabled={busy || isMe || account.adminByEnv}
            onClick={() => toggle('ban')}
          />
        )}
        {open === 'ban' && !account.ban && (
          <div className={styles.edit} role="group" aria-label="Durée du bannissement">
            {BANS.map((ban) => (
              <button
                key={ban.label}
                type="button"
                className={`${ds.btn} ${ds.btnSecondary}`}
                onClick={() => setConfirm(ban)}
              >
                {ban.label}
              </button>
            ))}
          </div>
        )}
        <Option
          icon={Trash2}
          label="Supprimer"
          danger
          disabled={busy || isMe}
          onClick={() => setConfirm('delete')}
        />
      </div>
      <ConfirmDialog
        isOpen={confirm !== null}
        title={confirm === 'delete' ? 'Supprimer ce compte ?' : `Bannir ${account.pseudo} ?`}
        message={
          confirm === 'delete'
            ? `Le compte de ${account.pseudo}, son niveau, ses succès et son avatar disparaissent. Ses parties passées restent dans les soirées. C’est définitif.`
            : `${account.pseudo} sort de son salon, est déconnecté partout et ne peut plus se connecter ${confirm?.detail ?? ''}.`
        }
        confirmText={confirm === 'delete' ? 'Supprimer' : 'Bannir'}
        variant="danger"
        onConfirm={() => void confirmed()}
        onCancel={() => setConfirm(null)}
      />
    </aside>
  )
}

function Option({
  icon: Icon,
  label,
  detail,
  danger,
  expanded,
  disabled,
  onClick,
}: {
  icon: LucideIcon
  label: string
  detail?: ReactNode
  danger?: boolean
  /** Une ligne qui en déplie une autre */
  expanded?: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      data-danger={danger || undefined}
      aria-expanded={expanded}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon size={18} aria-hidden="true" />
      <b>{label}</b>
      {detail && <small>{detail}</small>}
      <ChevronRight size={16} aria-hidden="true" />
    </button>
  )
}
