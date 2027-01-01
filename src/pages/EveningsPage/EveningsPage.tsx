import styles from '@/pages/EveningsPage/Evenings.module.scss'
import page from '@/pages/ProfilePage/ui/PlayerPage.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CalendarHeart, ChevronRight, UserX } from 'lucide-react'
import { toast } from 'sonner'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import EmptyState from '@/components/common/EmptyState'
import { useKept } from '@/hooks/useKept'
import { radioGroupKeys } from '@/lib/radioGroupKeys'
import { Faces, Rank } from '@/pages/EveningsPage/ui/bits'
import MyCard from '@/pages/ProfilePage/ui/MyCard'
import {
  describeEveningSize,
  ERASED_NAME,
  eraseMyName,
  formatEveningDate,
  loadMyEvenings,
  type EveningSummary,
} from '@/services/eveningService'

/** `/soirees` : la carte du joueur, et toutes ses soirées */
export default function EveningsPage() {
  useEffect(() => {
    document.title = 'Nos soirées · IozyTest'
  }, [])
  return (
    <div className={`${page.page} ${page.fit}`}>
      <MyCard />
      <div className={page.main}>
        <Evenings />
      </div>
    </div>
  )
}

/**
 * Les soirées (N-02) jouées sur cet appareil (et, connecté, sur le compte), la plus récente
 * d'abord, gardées un an. `limit` : les dernières seulement, sans titre ni filtre (page Amis).
 * « Effacer mon nom » (Q-09) est au bas de la liste entière.
 */
export function Evenings({ limit }: { limit?: number }) {
  const [evenings, setEvenings] = useKept<EveningSummary[] | null>('evenings', null)
  const [failed, setFailed] = useState(false)
  const [wonOnly, setWonOnly] = useState(false)
  const [confirmErase, setConfirmErase] = useState(false)

  const load = () => {
    setFailed(false)
    loadMyEvenings()
      .then(setEvenings)
      .catch(() => setFailed(true))
  }
  useEffect(load, [setEvenings])

  const erase = async () => {
    setConfirmErase(false)
    try {
      await eraseMyName()
      toast.success('Ton nom est retiré de tes parties.')
      load()
    } catch {
      toast.error('Impossible d’effacer ton nom pour l’instant. Réessaie dans un moment.')
    }
  }

  const won = evenings?.filter((e) => e.me.won) ?? []

  const list =
    !evenings && !failed ? (
      <div className={styles.list} role="status" aria-busy="true">
        <span className="iozy-sr-only">Chargement de tes parties…</span>
        {Array.from({ length: limit ?? 5 }, (_, i) => (
          <div key={i} aria-hidden="true" className={`iozy-skeleton ${styles.skeleton}`} />
        ))}
      </div>
    ) : !evenings ? (
      <EmptyState
        plain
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
        plain
        icon={CalendarHeart}
        title="Pas encore de partie"
        action={
          <Link to="/" className={`${ds.btn} ${limit ? ds.btnSecondary : ds.btnPrimary}`}>
            Jouer
          </Link>
        }
      />
    ) : (
      <ul className={`${styles.list} ${limit ? '' : styles.airy}`}>
        {(wonOnly ? won : evenings).slice(0, limit).map((evening) => (
          <li key={evening.id}>
            <Link to={`/soirees/${evening.id}`} className={styles.row}>
              <Rank rank={evening.me.rank} />
              <span className={styles.rowMain}>
                <span className={styles.rowTitle}>{evening.title}</span>
                <span className={styles.meta}>
                  {evening.title.includes(dayOf(evening)) ? '' : `${dayOf(evening)} · `}
                  {describeEveningSize(evening.games, evening.players)}
                </span>
              </span>
              <Faces looks={evening.faces} />
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    )

  if (limit) return list
  return (
    <section className={`${page.panel} ${page.grow}`} aria-labelledby="my-evenings">
      <div className={page.head}>
        <Link to="/amis" className={page.iconBtn} aria-label="Amis" title="Amis">
          <ArrowLeft size={20} aria-hidden="true" />
        </Link>
        <h2 id="my-evenings" className={page.title}>
          Nos soirées
        </h2>
        {evenings && evenings.length > 0 && (
          <div
            className={`${page.seg} ${page.aside} ${styles.filter}`}
            role="radiogroup"
            aria-label="Soirées montrées"
            onKeyDown={radioGroupKeys}
          >
            <button
              type="button"
              role="radio"
              aria-checked={!wonOnly}
              tabIndex={wonOnly ? -1 : 0}
              onClick={() => setWonOnly(false)}
            >
              Toutes
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={wonOnly}
              tabIndex={wonOnly ? 0 : -1}
              disabled={won.length === 0}
              onClick={() => setWonOnly(true)}
            >
              Gagnées {won.length}
            </button>
          </div>
        )}
      </div>
      {list}
      {evenings && evenings.length > 0 && (
        <button
          type="button"
          className={`${ds.btn} ${ds.btnTertiary} ${styles.erase}`}
          onClick={() => setConfirmErase(true)}
        >
          <UserX size={16} aria-hidden="true" />
          Effacer mon nom
        </button>
      )}
      <ConfirmDialog
        isOpen={confirmErase}
        title="Effacer ton nom ?"
        message={`On garde les scores, jamais ce que tu as tapé de faux. Ton nom devient « ${ERASED_NAME} » dans toutes tes parties, pour tout le monde. On ne pourra pas le remettre.`}
        confirmText="Effacer mon nom"
        cancelText="Garder"
        onConfirm={erase}
        onCancel={() => setConfirmErase(false)}
      />
    </section>
  )
}

/** « 14 décembre » : le titre par défaut le dit déjà, une soirée renommée non */
const dayOf = (evening: EveningSummary) =>
  formatEveningDate(evening.startedAt).replace(/ \d{4}$/, '')
