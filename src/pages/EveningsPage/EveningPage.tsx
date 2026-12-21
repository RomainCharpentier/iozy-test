import { themeNameOf } from '@/lib/game/subThemes'
import styles from '@/pages/EveningsPage/Evenings.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { CalendarX, Pencil, Zap } from 'lucide-react'
import { toast } from 'sonner'
import SectionHeader from '@/components/common/SectionHeader'
import EmptyState from '@/components/common/EmptyState'
import BackLink from '@/components/common/BackLink'
import { loadCategories } from '@/services/categoryService'
import {
  checkEveningTitle,
  describeEveningSize,
  describeSource,
  extractHighlights,
  fastestOf,
  formatEveningDate,
  formatSeconds,
  formatTime,
  foundShare,
  loadEvening,
  renameEvening,
  type Evening,
} from '@/services/eveningService'
import type { CategoryInfo } from '@/types'
import { teamById } from '@/lib/game/teams'

/** Le classement cumulé : barres (une série, une couleur) ou tableau */
function Standings({ evening }: { evening: Evening }) {
  const [view, setView] = useState<'bars' | 'table'>('bars')
  const max = Math.max(1, ...evening.standings.map((s) => s.points))
  // Rang de compétition : les ex æquo partagent le rang (classement déjà trié par points)
  const rankOf = (i: number) =>
    evening.standings.findIndex((s) => s.points === evening.standings[i].points) + 1
  return (
    <section className={`${ds.card} ${styles.block}`} aria-labelledby="standings-title">
      <div className={styles.blockHeader}>
        <h2 id="standings-title" className={styles.blockTitle}>
          Classement de la soirée
        </h2>
        <div className={styles.toggle} role="radiogroup" aria-label="Affichage du classement">
          {(
            [
              ['bars', 'Barres'],
              ['table', 'Tableau'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={view === id}
              className={`${styles.toggleBtn} ${view === id ? styles.toggleOn : ''}`}
              onClick={() => setView(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {view === 'bars' ? (
        <ol className={styles.bars}>
          {evening.standings.map((s, i) => (
            <li key={s.participant} className={styles.bar}>
              <span className={styles.barRank}>{rankOf(i)}</span>
              <span className={styles.barName}>
                <span aria-hidden="true">{s.avatar}</span> {s.name}
              </span>
              <span className={styles.barTrack} aria-hidden="true">
                <span className={styles.barFill} style={{ width: `${(s.points / max) * 100}%` }} />
              </span>
              <span className={styles.barValue}>
                {s.points} pt{s.points > 1 ? 's' : ''}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Rang</th>
              <th scope="col">Joueur</th>
              <th scope="col">Points</th>
              <th scope="col">Parties gagnées</th>
              <th scope="col">Parties jouées</th>
            </tr>
          </thead>
          <tbody>
            {evening.standings.map((s, i) => (
              <tr key={s.participant}>
                <td>{rankOf(i)}</td>
                <th scope="row">
                  <span aria-hidden="true">{s.avatar}</span> {s.name}
                </th>
                <td>{s.points}</td>
                <td>{s.wins}</td>
                <td>{s.games}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

/**
 * La fiche d'une soirée (N-02) : son nom (modifiable par qui y était), le
 * classement cumulé, puis chaque partie avec ses extraits et qui les a trouvés.
 */
export default function EveningPage() {
  const { id = '' } = useParams()
  const [evening, setEvening] = useState<Evening | null | undefined>(undefined)
  const [categories, setCategories] = useState<CategoryInfo[]>([])
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState('')
  const [titleError, setTitleError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    loadEvening(id)
      .then((e) => !cancelled && setEvening(e))
      .catch(() => !cancelled && setEvening(null))
    loadCategories()
      .then((c) => !cancelled && setCategories(c))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [id])

  useEffect(() => {
    if (evening) document.title = `${evening.title} · IozyTest`
  }, [evening])

  if (evening === undefined) {
    return (
      <div className={styles.page} role="status">
        <span className="iozy-sr-only">Chargement de la soirée…</span>
        <div aria-hidden="true" className={`iozy-skeleton ${styles.skeletonTall}`} />
      </div>
    )
  }
  if (evening === null) {
    return (
      <div className={styles.page}>
        <BackLink to="/profil" label="Profil" />
        <EmptyState
          icon={CalendarX}
          title="Soirée introuvable"
          detail="Le lien est faux, ou la soirée a plus d’un an : elle a été effacée."
        />
      </div>
    )
  }

  const nameOf = (key: string) => evening.participants.find((p) => p.key === key)?.name ?? '?'
  const themeName = (cat: string) => themeNameOf(cat, categories)

  const saveTitle = async () => {
    const error = checkEveningTitle(title)
    setTitleError(error)
    if (error) return
    try {
      setEvening(await renameEvening(evening.id, title))
      setEditing(false)
    } catch {
      toast.error('Seuls ceux qui y étaient peuvent renommer la soirée.')
    }
  }

  return (
    <div className={styles.page}>
      <BackLink to="/profil" label="Profil" />
      {editing ? (
        <form
          className={styles.rename}
          onSubmit={(e) => {
            e.preventDefault()
            void saveTitle()
          }}
        >
          <label htmlFor="evening-title" className={styles.renameLabel}>
            Nom de la soirée
          </label>
          <div className={styles.renameRow}>
            <input
              id="evening-title"
              className={ds.input}
              value={title}
              maxLength={60}
              onChange={(e) => setTitle(e.target.value)}
              aria-invalid={titleError ? true : undefined}
              aria-describedby={titleError ? 'evening-title-error' : undefined}
              autoFocus
            />
            <button type="submit" className={`${ds.btn} ${ds.btnPrimary}`}>
              Enregistrer
            </button>
            <button
              type="button"
              className={`${ds.btn} ${ds.btnSecondary}`}
              onClick={() => setEditing(false)}
            >
              Annuler
            </button>
          </div>
          {titleError && (
            <p id="evening-title-error" className={styles.error} role="alert">
              {titleError}
            </p>
          )}
        </form>
      ) : (
        <SectionHeader
          level={1}
          title={evening.title}
          subtitle={`${formatEveningDate(evening.startedAt, 'long')} · ${describeEveningSize(
            evening.games.length,
            evening.participants.length
          )}`}
          action={
            <button
              type="button"
              className={`${ds.btn} ${ds.btnSecondary}`}
              onClick={() => {
                setTitle(evening.title)
                setTitleError(null)
                setEditing(true)
              }}
            >
              <Pencil size={16} aria-hidden="true" />
              Renommer
            </button>
          }
        />
      )}

      <Standings evening={evening} />

      {evening.games.map((game, index) => {
        const { nobody } = extractHighlights(game)
        const fastest = fastestOf(game)
        const players = game.ranking.length
        return (
          <section
            key={game.endedAt + index}
            className={`${ds.card} ${styles.block}`}
            aria-labelledby={`game-${index}`}
          >
            <div className={styles.blockHeader}>
              <h2 id={`game-${index}`} className={styles.blockTitle}>
                Partie {index + 1} · {formatTime(game.endedAt)}
              </h2>
              <span className={styles.blockMeta}>
                {describeSource(game.source, themeName)} · {game.questionCount} extraits ·{' '}
                {game.mode === 'speed' ? 'Rapidité' : 'Classique'}
              </span>
            </div>
            <ol className={styles.podiumLine}>
              {game.ranking.slice(0, 3).map((r) => (
                <li key={r.participant}>
                  <strong>{r.rank}</strong> {nameOf(r.participant)} · {r.score}
                </li>
              ))}
            </ol>
            {game.teams && game.teams.length > 0 && (
              <ol className={styles.teamLine} aria-label="Les équipes" data-testid="evening-teams">
                {game.teams.map((t) => {
                  const def = teamById(t.id)
                  return (
                    <li
                      key={t.id}
                      style={{ '--team-tone': def?.tone } as React.CSSProperties}
                      className={styles.teamEntry}
                    >
                      <strong>{t.rank}</strong> {def?.name ?? t.id} · {t.score}
                      <span className={styles.teamMembers}>{t.members.map(nameOf).join(', ')}</span>
                    </li>
                  )
                })}
              </ol>
            )}
            {(fastest || nobody.length > 0) && (
              <p className={styles.moments}>
                {fastest && (
                  <span>
                    <Zap size={14} aria-hidden="true" /> {nameOf(fastest.participant)} a trouvé «{' '}
                    {fastest.answer} » en {formatSeconds(fastest.ms)}.
                  </span>
                )}
                {nobody.length > 0 && (
                  <span>
                    Personne n’a trouvé{' '}
                    {nobody.length > 1 ? `${nobody.length} extraits` : `« ${nobody[0].answer} »`}.
                  </span>
                )}
              </p>
            )}
            <details className={styles.extracts}>
              <summary>Les {game.extracts.length} extraits</summary>
              <ul>
                {game.extracts.map((extract, i) => (
                  <li key={i} className={styles.extract}>
                    <span className={styles.extractAnswer}>{extract.answer}</span>
                    <span className={styles.extractMeta}>
                      {themeName(extract.category)} · trouvé par{' '}
                      {foundShare(extract.foundBy, players)}
                      {extract.foundBy.length > 0 && extract.foundBy.length < players
                        ? ` (${extract.foundBy.map(nameOf).join(', ')})`
                        : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          </section>
        )
      })}
    </div>
  )
}
