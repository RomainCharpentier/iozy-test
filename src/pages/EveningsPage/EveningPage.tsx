import { themeNameOf } from '@/lib/game/subThemes'
import styles from '@/pages/EveningsPage/Evenings.module.scss'
import page from '@/pages/ProfilePage/ui/PlayerPage.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CalendarX,
  Check,
  Heart,
  LayoutGrid,
  MicVocal,
  Pencil,
  Sparkles,
  X,
  Zap,
} from 'lucide-react'
import { toast } from 'sonner'
import EmptyState from '@/components/common/EmptyState'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import ThemeIcon from '@/components/common/ThemeIcon'
import { modeOf, type GameModeId } from '@/lib/game/modes'
import { readRules, formatScore } from '@/lib/game/rules'
import { teamById } from '@/lib/game/teams'
import { themeLookOf } from '@/lib/game/themeLook'
import { radioGroupKeys } from '@/lib/radioGroupKeys'
import { Faces, Rank, rankLabel } from '@/pages/EveningsPage/ui/bits'
import MyCard from '@/pages/ProfilePage/ui/MyCard'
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
  loadMyEvenings,
  renameEvening,
  type Evening,
  type EveningGame,
} from '@/services/eveningService'
import type { CategoryInfo } from '@/types'

const MODE_ICONS: Record<GameModeId, typeof Zap> = {
  classic: Pencil,
  speed: Zap,
  survival: Heart,
  choices: LayoutGrid,
  artists: MicVocal,
  frenzy: Sparkles,
}

const modeOfGame = (game: EveningGame) => modeOf(readRules({ mode: game.mode, ...game.rules }))

const points = (n: number) => `${formatScore(n)} pt${n >= 2 ? 's' : ''}`

/**
 * La fiche d'une soirée (N-02) : son nom (modifiable par qui y était), le classement cumulé avec
 * les points de chaque partie, puis une partie à la fois : ses extraits et qui les a trouvés.
 */
export default function EveningPage() {
  const { id = '' } = useParams()
  const [evening, setEvening] = useState<Evening | null | undefined>(undefined)
  const [categories, setCategories] = useState<CategoryInfo[]>([])
  // La clé de ce joueur dans la soirée ; null s'il n'y était pas (un lien partagé)
  const [myKey, setMyKey] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setEvening(undefined)
    setMyKey(null)
    loadEvening(id)
      .then((e) => !cancelled && setEvening(e))
      .catch(() => !cancelled && setEvening(null))
    loadMyEvenings()
      .then((mine) => !cancelled && setMyKey(mine.find((e) => e.id === id)?.me.key ?? null))
      .catch(() => {})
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

  // Rang de compétition : les ex æquo partagent le rang (classement déjà trié par points)
  const rankOf = (pts: number) => evening!.standings.findIndex((s) => s.points === pts) + 1
  // Personne n'a marqué : pas de premier
  const scored = (evening?.standings[0]?.points ?? 0) > 0
  const mine = evening?.standings.find((s) => s.participant === myKey)

  return (
    <div className={`${page.page} ${page.fit}`}>
      <MyCard
        result={
          mine && scored
            ? {
                label:
                  rankOf(mine.points) === 1 && mine.points > 0
                    ? 'Gagne la soirée'
                    : `${rankLabel(rankOf(mine.points))} de la soirée`,
                points: points(mine.points),
              }
            : undefined
        }
      />
      <div className={page.main}>
        {evening === undefined ? (
          <div role="status" className={page.grow}>
            <span className="iozy-sr-only">Chargement de la soirée…</span>
            <div aria-hidden="true" className={`iozy-skeleton ${styles.skeletonTall}`} />
          </div>
        ) : evening === null ? (
          <section className={`${page.panel} ${page.grow}`}>
            <BackToList />
            <EmptyState
              plain
              icon={CalendarX}
              title="Soirée introuvable"
              detail="Le lien est faux, ou la soirée a plus d’un an : elle a été effacée."
            />
          </section>
        ) : (
          <>
            <section className={page.panel} aria-labelledby="evening-name">
              <EveningHead evening={evening} onRenamed={setEvening} />
              <ol
                className={styles.standings}
                style={{ '--games': evening.games.length } as CSSProperties}
                aria-label="Classement de la soirée"
              >
                {evening.standings.map((s) => (
                  <li key={s.participant} className={styles.standing}>
                    <Rank rank={scored ? rankOf(s.points) : null} />
                    <PlayerAvatar look={s.look} className={styles.standingFace} />
                    <b className={styles.standingName}>{s.name}</b>
                    <span className={styles.track} aria-hidden="true">
                      <i
                        style={{
                          width: `${(s.points / Math.max(1, evening.standings[0].points)) * 100}%`,
                        }}
                      />
                    </span>
                    <span className={styles.perGame}>
                      {evening.games.map((game, i) => {
                        const line = game.ranking.find((r) => r.participant === s.participant)
                        return (
                          <span
                            key={i}
                            data-won={line?.rank === 1 && line.score > 0 ? 'true' : undefined}
                            title={`Partie ${i + 1}`}
                          >
                            {line ? formatScore(line.score) : '—'}
                          </span>
                        )
                      })}
                    </span>
                    <strong className={styles.total}>
                      {formatScore(s.points)}
                      <span className="iozy-sr-only"> points</span>
                    </strong>
                  </li>
                ))}
              </ol>
            </section>
            {evening.games.length > 0 && (
              <Games evening={evening} myKey={myKey} categories={categories} />
            )}
          </>
        )}
      </div>
    </div>
  )
}

function BackToList() {
  return (
    <Link to="/soirees" className={page.iconBtn} aria-label="Nos soirées" title="Nos soirées">
      <ArrowLeft size={20} aria-hidden="true" />
    </Link>
  )
}

/** Le nom de la soirée, sa date et sa taille ; le crayon l'ouvre en champ */
function EveningHead({
  evening,
  onRenamed,
}: {
  evening: Evening
  onRenamed: (evening: Evening) => void
}) {
  const [title, setTitle] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    if (title === null) return
    const wrong = checkEveningTitle(title)
    setError(wrong)
    if (wrong) return
    try {
      onRenamed(await renameEvening(evening.id, title))
      setTitle(null)
    } catch {
      toast.error('Seuls ceux qui y étaient peuvent renommer la soirée.')
    }
  }

  if (title !== null) {
    return (
      <form
        className={page.head}
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <label htmlFor="evening-title" id="evening-name" className="iozy-sr-only">
          Nom de la soirée
        </label>
        <input
          id="evening-title"
          className={`${ds.input} ${styles.renameInput}`}
          value={title}
          maxLength={60}
          onChange={(e) => setTitle(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'evening-title-error' : undefined}
          autoFocus
        />
        <button type="submit" className={`${ds.btn} ${ds.btnPrimary}`}>
          Enregistrer
        </button>
        <button
          type="button"
          className={`${ds.btn} ${ds.btnSecondary}`}
          onClick={() => {
            setTitle(null)
            setError(null)
          }}
        >
          Annuler
        </button>
        {error && (
          <p id="evening-title-error" className={styles.error} role="alert">
            {error}
          </p>
        )}
      </form>
    )
  }
  return (
    <div className={`${page.head} ${styles.eveningHead}`}>
      <BackToList />
      <div>
        <h2 id="evening-name" className={page.title}>
          {evening.title}
        </h2>
        <p className={styles.meta}>
          {formatEveningDate(evening.startedAt, 'long')} ·{' '}
          {describeEveningSize(evening.games.length, evening.participants.length)}
        </p>
      </div>
      <button
        type="button"
        className={`${page.iconBtn} ${page.aside}`}
        aria-label="Renommer"
        title="Renommer"
        onClick={() => setTitle(evening.title)}
      >
        <Pencil size={20} aria-hidden="true" />
      </button>
    </div>
  )
}

/** Une partie à la fois : ses équipes, ses moments, ses extraits et qui les a trouvés */
function Games({
  evening,
  myKey,
  categories,
}: {
  evening: Evening
  myKey: string | null
  categories: CategoryInfo[]
}) {
  const [open, setOpen] = useState(0)
  const game = evening.games[open]
  const playerOf = (key: string) => evening.participants.find((p) => p.key === key)
  const nameOf = (key: string) => playerOf(key)?.name ?? '?'
  const themeName = (cat: string) => themeNameOf(cat, categories)
  const { nobody } = extractHighlights(game)
  const fastest = fastestOf(game)
  // Deux parties du même jeu : leur numéro les distingue
  const repeated = new Set(evening.games.map((g) => modeOfGame(g).id)).size < evening.games.length
  const iPlayed = game.ranking.some((r) => r.participant === myKey)

  return (
    <section className={`${page.panel} ${page.grow} ${styles.game}`} aria-label="Les parties">
      <div className={page.head}>
        <div className={page.seg} role="radiogroup" aria-label="Partie" onKeyDown={radioGroupKeys}>
          {evening.games.map((g, i) => {
            const mode = modeOfGame(g)
            const Icon = MODE_ICONS[mode.id]
            return (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={i === open}
                aria-label={`Partie ${i + 1}, ${mode.name}`}
                tabIndex={i === open ? 0 : -1}
                onClick={() => setOpen(i)}
              >
                <Icon size={16} aria-hidden="true" />
                {mode.name}
                {repeated && ` ${i + 1}`}
              </button>
            )
          })}
        </div>
        <p className={`${styles.meta} ${page.aside}`}>
          {formatTime(game.endedAt)} · {game.questionCount} extraits ·{' '}
          {describeSource(game.source, themeName)}
        </p>
      </div>
      {game.teams && game.teams.length > 0 && (
        <ol className={styles.teams} aria-label="Les équipes" data-testid="evening-teams">
          {game.teams.map((t) => {
            const def = teamById(t.id)
            return (
              <li key={t.id} style={{ '--team-tone': def?.tone } as CSSProperties}>
                <strong>{t.rank}</strong> {def?.name ?? t.id} · {formatScore(t.score)}
                <span className={styles.meta}>{t.members.map(nameOf).join(', ')}</span>
              </li>
            )
          })}
        </ol>
      )}
      {(fastest || nobody.length > 0) && (
        <p className={`${styles.meta} ${styles.moments}`}>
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
      <ol className={styles.extracts} key={open} aria-label="Les extraits" tabIndex={0}>
        {game.extracts.map((extract, i) => {
          const theme = [extract.category].flat()[0] ?? ''
          const found = myKey !== null && extract.foundBy.includes(myKey)
          return (
            <li key={i} className={styles.extract}>
              <span className={styles.number}>{i + 1}</span>
              <span
                className={styles.theme}
                style={{ '--tone': themeLookOf(theme).tone } as CSSProperties}
              >
                <ThemeIcon categoryId={theme} size={20} />
              </span>
              <span className={styles.rowMain}>
                <b className={styles.answer}>{extract.answer}</b>
                <span className={styles.meta}>{theme && themeName(theme)}</span>
              </span>
              {extract.foundBy.length > 0 ? (
                <Faces
                  looks={extract.foundBy.slice(0, 5).map((key) => playerOf(key)?.look ?? null)}
                  label={`Trouvé par ${foundShare(extract.foundBy, game.ranking.length)} : ${extract.foundBy.map(nameOf).join(', ')}`}
                />
              ) : (
                <span className="iozy-sr-only">Trouvé par personne</span>
              )}
              {iPlayed && (
                <span
                  className={styles.verdict}
                  data-found={found ? 'true' : undefined}
                  role="img"
                  aria-label={found ? 'Trouvé' : 'Raté'}
                >
                  {found ? <Check size={16} strokeWidth={3} /> : <X size={14} strokeWidth={3} />}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
