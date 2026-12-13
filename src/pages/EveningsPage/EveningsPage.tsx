import styles from '@/pages/EveningsPage/Evenings.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarHeart, ChevronRight, Trophy } from 'lucide-react'
import SectionHeader from '@/components/common/SectionHeader'
import EmptyState from '@/components/common/EmptyState'
import { useAccount } from '@/lib/account/GameAccount'
import {
  describeEveningSize,
  formatEveningDate,
  loadMyEvenings,
  type EveningSummary,
} from '@/services/eveningService'

/**
 * « Mes parties » (N-02) : les soirées jouées sur cet appareil (et, connecté, sur le
 * compte), la plus récente d'abord, gardées un an. Vit dans le Profil (`embedded` : sans
 * titre ; `limit` : les dernières seulement) ; `/soirees` y mène. « Effacer mon nom » (Q-09)
 * est dans les Réglages.
 */
export default function EveningsPage({
  embedded = false,
  limit,
}: {
  embedded?: boolean
  limit?: number
}) {
  const account = useAccount()
  const [evenings, setEvenings] = useState<EveningSummary[] | null>(null)
  const [failed, setFailed] = useState(false)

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

  const subtitle =
    evenings === null
      ? 'Chargement de tes parties…'
      : evenings.length === 0
        ? undefined
        : `${evenings.length} soirée${evenings.length > 1 ? 's' : ''} ${
            account ? 'sur ton compte et cet appareil' : 'sur cet appareil'
          }, gardées un an.`

  return (
    <div className={styles.page}>
      {!embedded && (
        <SectionHeader
          level={1}
          title={<span id="my-games">Mes parties</span>}
          subtitle={subtitle}
        />
      )}

      {evenings === null ? (
        <div className={styles.list} role="status">
          <span className="iozy-sr-only">Chargement de tes parties…</span>
          {Array.from({ length: limit ?? 3 }, (_, i) => (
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
          plain={limit !== undefined}
          icon={CalendarHeart}
          title="Pas encore de partie"
          action={
            <Link to="/" className={`${ds.btn} ${ds.btnPrimary}`}>
              Jouer
            </Link>
          }
        />
      ) : (
        <ul className={styles.list}>
          {evenings.slice(0, limit).map((evening) => (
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
    </div>
  )
}
