import styles from '@/pages/EveningsPage/Evenings.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarHeart, ChevronRight, Trophy, UserX } from 'lucide-react'
import { toast } from 'sonner'
import SectionHeader from '@/components/common/SectionHeader'
import EmptyState from '@/components/common/EmptyState'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import { useAccount } from '@/lib/account/GameAccount'
import {
  ERASED_NAME,
  describeEveningSize,
  eraseMyName,
  formatEveningDate,
  loadMyEvenings,
  type EveningSummary,
} from '@/services/eveningService'

/**
 * « Mes parties » (N-02) : les soirées jouées sur cet appareil (et, connecté, sur le
 * compte), la plus récente d'abord. Gardées un an ; « Effacer mon nom » (Q-09).
 * Vit dans le Profil (`embedded` : l'onglet « Mes parties » sert de titre) ; `/soirees` y mène.
 */
export default function EveningsPage({ embedded = false }: { embedded?: boolean }) {
  const account = useAccount()
  const [evenings, setEvenings] = useState<EveningSummary[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [confirmErase, setConfirmErase] = useState(false)

  const load = () => {
    setFailed(false)
    loadMyEvenings()
      .then(setEvenings)
      .catch(() => {
        setFailed(true)
        setEvenings([])
      })
  }
  useEffect(load, [])

  const erase = async () => {
    setConfirmErase(false)
    try {
      const count = await eraseMyName()
      toast.success(
        count > 0
          ? `Ton nom est retiré de ${count} soirée${count > 1 ? 's' : ''}.`
          : 'Ton nom n’apparaît dans aucune soirée.'
      )
      load()
    } catch {
      toast.error('Impossible d’effacer ton nom pour l’instant. Réessaie dans un moment.')
    }
  }

  const subtitle =
    evenings === null
      ? 'Chargement de tes parties…'
      : evenings.length === 0
        ? 'Chaque partie terminée entre ici, avec ceux qui y étaient.'
        : `${evenings.length} soirée${evenings.length > 1 ? 's' : ''} ${
            account ? 'sur ton compte et cet appareil' : 'sur cet appareil'
          }, gardées un an.`

  return (
    <div className={styles.page}>
      {/* Dans le Profil, l'onglet « Mes parties » sert de titre */}
      {embedded ? (
        <p className={styles.lead}>{subtitle}</p>
      ) : (
        <SectionHeader
          level={1}
          title={<span id="my-games">Mes parties</span>}
          subtitle={subtitle}
        />
      )}

      {evenings === null ? (
        <div className={styles.list} role="status">
          <span className="iozy-sr-only">Chargement des soirées…</span>
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} aria-hidden="true" className={`iozy-skeleton ${styles.skeleton}`} />
          ))}
        </div>
      ) : failed ? (
        <EmptyState
          icon={CalendarHeart}
          title="Tes parties ne répondent pas"
          detail="Le serveur n’a pas pu les lire. Les parties continuent de s’enregistrer."
          action={
            <button type="button" className={`${ds.btn} ${ds.btnSecondary}`} onClick={load}>
              Réessayer
            </button>
          }
        />
      ) : evenings.length === 0 ? (
        <EmptyState
          icon={CalendarHeart}
          title="Pas encore de partie"
          detail="Joue une partie jusqu’au bout : elle apparaîtra ici, avec le classement et les extraits."
          action={
            <Link to="/" className={`${ds.btn} ${ds.btnPrimary}`}>
              Jouer
            </Link>
          }
        />
      ) : (
        <ul className={styles.list}>
          {evenings.map((evening) => (
            <li key={evening.id}>
              <Link to={`/soirees/${evening.id}`} className={`${ds.card} ${styles.row}`}>
                <span className={styles.rowMain}>
                  <span className={styles.rowTitle}>{evening.title}</span>
                  <span className={styles.rowMeta}>
                    {formatEveningDate(evening.startedAt)} ·{' '}
                    {describeEveningSize(evening.games, evening.players)}
                  </span>
                </span>
                {evening.winner && (
                  <span className={styles.winner}>
                    <Trophy size={16} aria-hidden="true" />
                    <span aria-hidden="true">{evening.winner.avatar}</span>
                    {evening.winner.name}
                  </span>
                )}
                <ChevronRight size={18} aria-hidden="true" className={styles.chevron} />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section className={`${ds.card} ${styles.privacy}`} aria-labelledby="erase-title">
        <h2 id="erase-title" className={styles.privacyTitle}>
          Ton nom dans les soirées
        </h2>
        <p className={styles.privacyText}>
          On garde les scores et qui a trouvé, jamais ce que tu as tapé de faux. Les soirées
          s’effacent au bout d’un an. Tu peux retirer ton nom dès maintenant : tu deviens «{' '}
          {ERASED_NAME} »
          {account
            ? ' dans les soirées de ce compte et de cet appareil'
            : ' dans les soirées jouées sur cet appareil'}
          .
        </p>
        <button
          type="button"
          className={`${ds.btn} ${ds.btnSecondary}`}
          onClick={() => setConfirmErase(true)}
        >
          <UserX size={16} aria-hidden="true" />
          Effacer mon nom
        </button>
      </section>

      <ConfirmDialog
        isOpen={confirmErase}
        title="Effacer ton nom ?"
        message={`Ton nom devient « ${ERASED_NAME} » dans toutes tes soirées, pour tout le monde. On ne pourra pas le remettre.`}
        confirmText="Effacer mon nom"
        cancelText="Garder"
        variant="warning"
        onConfirm={erase}
        onCancel={() => setConfirmErase(false)}
      />
    </div>
  )
}
