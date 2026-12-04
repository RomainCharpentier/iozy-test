import styles from '@/pages/PacksPage/PackPage.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { EyeOff, Library, Pencil, Play, Plus, Search, Trash2, X } from 'lucide-react'
import BackLink from '@/components/common/BackLink'
import EmptyState from '@/components/common/EmptyState'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import PackCover from '@/components/common/PackCover'
import { useCanEdit } from '@/hooks/useCanEdit'
import {
  DEFAULT_COVER,
  PACK_DESCRIPTION_MAX,
  PACK_NAME_MAX,
  PACK_TONES,
  checkPackName,
  createPack,
  deletePack,
  describeLinkIssue,
  describePackSize,
  isNotFound,
  isPackConflict,
  loadLinkIssues,
  loadPack,
  loadPacks,
  questionKey,
  savePack,
  type LinkIssue,
  type Pack,
  type PackCover as Cover,
  type PackDetail,
  type PackSummary,
} from '@/services/packService'
import { QuestionService } from '@/services/questionService'
import { loadCategories } from '@/services/categoryService'
import {
  describeDifficulty,
  loadDifficulty,
  type ExtractDifficulty,
} from '@/services/eveningService'
import { usePlayPack } from '@/pages/PacksPage/usePlayPack'
import type { CategoryInfo, Question } from '@/types'

const SEARCH_RESULTS_MAX = 8

function categoriesOf(question: Question): string[] {
  return Array.isArray(question.category) ? question.category : [question.category]
}

/** La page d'un pack : de quoi décider de le jouer, puis son contenu pour qui le prépare. */
export default function PackPage() {
  const { id = '' } = useParams()
  const isNew = id === 'nouveau'
  const canEdit = useCanEdit()

  if (canEdit === undefined) {
    return (
      <p role="status" className={styles.loading}>
        Chargement du pack…
      </p>
    )
  }
  if (isNew) return canEdit ? <PackForm /> : <NotFound />
  return canEdit ? <PackEditor id={id} /> : <PackGuestView id={id} />
}

function NotFound() {
  return (
    <>
      <BackLink to="/packs" label="Éditeur" />
      <EmptyState
        icon={Library}
        title="Pack introuvable"
        detail="Il a peut-être été supprimé."
        action={
          <Link to="/packs" className={`${ds.btn} ${ds.btnSecondary}`}>
            Voir les packs
          </Link>
        }
      />
    </>
  )
}

/** Vue invité (A-12, F-02) : ni titres ni vignettes, seulement de quoi lancer. */
function PackGuestView({ id }: { id: string }) {
  const [pack, setPack] = useState<PackSummary | null | undefined>(undefined)
  const { play, sheet } = usePlayPack()

  useEffect(() => {
    let cancelled = false
    loadPacks().then((list) => !cancelled && setPack(list.find((p) => p.id === id) ?? null))
    return () => {
      cancelled = true
    }
  }, [id])

  if (pack === undefined) {
    return (
      <p role="status" className={styles.loading}>
        Chargement du pack…
      </p>
    )
  }
  if (pack === null) return <NotFound />

  return (
    <>
      <BackLink to="/packs" label="Éditeur" />
      <section className={styles.hero}>
        <PackCover cover={pack.cover} name={pack.name} size="lg" />
        <div className={styles.heroText}>
          <h1 className={styles.title}>{pack.name}</h1>
          {pack.description && <p className={styles.description}>{pack.description}</p>}
          <p className={styles.meta}>
            {pack.count > 0 ? describePackSize(pack.count) : 'Aucun extrait jouable'}
          </p>
          <div className={styles.heroActions}>
            <button
              type="button"
              className={`${ds.btn} ${ds.btnPrimary}`}
              onClick={() => play(pack)}
              disabled={pack.count === 0}
            >
              <Play size={16} aria-hidden="true" />
              Jouer ce pack
            </button>
          </div>
          <p className={styles.hidden}>
            <EyeOff size={16} aria-hidden="true" />
            Les titres sont cachés pour ne pas gâcher la partie. Seul l’éditeur de la banque modifie
            ce pack.
          </p>
        </div>
      </section>
      {sheet}
    </>
  )
}

/** Nom, description et couverture : la création d'un pack, et sa modification. */
function CoverFields({
  name,
  description,
  cover,
  onChange,
  error,
}: {
  name: string
  description: string
  cover: Cover
  onChange: (patch: { name?: string; description?: string; cover?: Cover }) => void
  error: string | null
}) {
  return (
    <div className={styles.fields}>
      <label className={styles.field}>
        <span className={styles.label}>Nom du pack</span>
        <input
          className="iozy-field"
          value={name}
          maxLength={PACK_NAME_MAX}
          onChange={(e) => onChange({ name: e.target.value })}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'pack-name-error' : undefined}
          autoFocus
        />
        {error && (
          <span id="pack-name-error" className={styles.error} role="alert">
            {error}
          </span>
        )}
      </label>
      <label className={styles.field}>
        <span className={styles.label}>Description (facultative)</span>
        <textarea
          className="iozy-field"
          value={description}
          maxLength={PACK_DESCRIPTION_MAX}
          rows={2}
          onChange={(e) => onChange({ description: e.target.value })}
        />
      </label>
      <div className={styles.coverRow}>
        <label className={styles.field}>
          <span className={styles.label}>Emoji</span>
          <input
            className={`iozy-field ${styles.emojiInput}`}
            value={cover.emoji}
            maxLength={8}
            onChange={(e) => onChange({ cover: { ...cover, emoji: e.target.value } })}
          />
        </label>
        <fieldset className={styles.tones}>
          <legend className={styles.label}>Couleur</legend>
          {PACK_TONES.map((tone) => (
            <label key={tone.id} className={styles.tone}>
              <input
                type="radio"
                name="pack-tone"
                checked={cover.tone === tone.id}
                onChange={() => onChange({ cover: { ...cover, tone: tone.id } })}
              />
              <PackCover cover={{ emoji: '', tone: tone.id }} name={tone.label} size="sm" />
              <span className="iozy-sr-only">{tone.label}</span>
            </label>
          ))}
        </fieldset>
        <PackCover cover={cover} name={name} size="md" />
      </div>
    </div>
  )
}

function PackForm() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [cover, setCover] = useState<Cover>(DEFAULT_COVER)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const problem = checkPackName(name)
    setError(problem)
    if (problem) return
    setSaving(true)
    try {
      const pack = await createPack({ name: name.trim(), description: description.trim(), cover })
      toast.success(`Pack « ${pack.name} » créé : ajoute-lui des extraits.`)
      navigate(`/packs/${encodeURIComponent(pack.id)}`, { replace: true })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Impossible de créer le pack')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <BackLink to="/packs" label="Éditeur" />
      <form className={styles.form} onSubmit={submit}>
        <h1 className={styles.title}>Nouveau pack</h1>
        <CoverFields
          name={name}
          description={description}
          cover={cover}
          error={error}
          onChange={(patch) => {
            if (patch.name !== undefined) setName(patch.name)
            if (patch.description !== undefined) setDescription(patch.description)
            if (patch.cover) setCover(patch.cover)
          }}
        />
        <div className={styles.formActions}>
          <Link to="/packs" className={`${ds.btn} ${ds.btnSecondary}`}>
            Annuler
          </Link>
          <button type="submit" className={`${ds.btn} ${ds.btnPrimary}`} disabled={saving}>
            Créer le pack
          </button>
        </div>
      </form>
    </>
  )
}

function PackEditor({ id }: { id: string }) {
  const navigate = useNavigate()
  const [pack, setPack] = useState<PackDetail | null | undefined>(undefined)
  const [bank, setBank] = useState<Question[]>([])
  const [issues, setIssues] = useState<LinkIssue[]>([])
  // Réussite de chaque extrait dans les parties passées (D-02)
  const [difficulty, setDifficulty] = useState<Record<string, ExtractDifficulty>>({})
  const [categories, setCategories] = useState<CategoryInfo[]>([])
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState({ name: '', description: '', cover: DEFAULT_COVER })
  const [draftError, setDraftError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [saving, setSaving] = useState(false)
  const { play, sheet } = usePlayPack()

  const reload = useCallback(async () => {
    try {
      setPack(await loadPack(id))
    } catch (error) {
      if (isNotFound(error)) setPack(null)
      else toast.error(error instanceof Error ? error.message : 'Pack illisible')
    }
  }, [id])

  useEffect(() => {
    void reload()
    QuestionService.getAllQuestions()
      .then(setBank)
      .catch(() => setBank([]))
    loadLinkIssues()
      .then(setIssues)
      .catch(() => setIssues([]))
    loadDifficulty().then(setDifficulty)
    loadCategories()
      .then(setCategories)
      .catch(() => {})
  }, [reload])

  const issueByKey = useMemo(() => new Map(issues.map((i) => [i.key, i])), [issues])
  const themeName = (cat: string) => categories.find((c) => c.id === cat)?.name ?? cat

  // Une écriture du pack : la version lue part avec, un conflit recharge sans rien écraser
  const persist = async (next: Pack, done?: string) => {
    if (!pack) return
    setSaving(true)
    try {
      const saved = await savePack(next)
      const byKey = new Map([...pack.questions, ...bank].map((q) => [questionKey(q), q]))
      const questions = saved.questionIds
        .map((key) => byKey.get(key))
        .filter((q): q is Question => !!q)
      setPack({
        ...saved,
        questions,
        missing: saved.questionIds.filter((key) => !byKey.has(key)),
      })
      if (done) toast.success(done)
      return true
    } catch (error) {
      if (isPackConflict(error)) {
        toast.error('Ce pack a été modifié ailleurs entre-temps : il est rechargé.')
        await reload()
      } else {
        toast.error(error instanceof Error ? error.message : 'Impossible d’enregistrer le pack')
      }
      return false
    } finally {
      setSaving(false)
    }
  }

  if (pack === undefined) {
    return (
      <p role="status" className={styles.loading}>
        Chargement du pack…
      </p>
    )
  }
  if (pack === null) return <NotFound />

  const inPack = new Set(pack.questionIds)
  const playableCount = pack.questions.filter(
    (q) => issueByKey.get(questionKey(q))?.status !== 'dead'
  ).length
  const themes = [...new Set(pack.questions.flatMap(categoriesOf))].sort()
  const summary: PackSummary = {
    id: pack.id,
    name: pack.name,
    description: pack.description,
    cover: pack.cover,
    count: playableCount,
    categories: themes,
    updatedAt: pack.updatedAt,
  }

  const needle = query.trim().toLowerCase()
  const results = needle
    ? bank
        .filter((q) => !inPack.has(questionKey(q)))
        .filter(
          (q) =>
            q.answer.toLowerCase().includes(needle) ||
            (q.aliases ?? []).some((a) => a.toLowerCase().includes(needle)) ||
            categoriesOf(q).some((c) => themeName(c).toLowerCase().includes(needle))
        )
    : []

  const add = (question: Question) =>
    persist(
      { ...pack, questionIds: [...pack.questionIds, questionKey(question)] },
      `« ${question.answer} » ajouté au pack.`
    )
  const removeKey = (key: string, label: string) =>
    persist(
      { ...pack, questionIds: pack.questionIds.filter((k) => k !== key) },
      `${label} retiré du pack (il reste dans la banque).`
    )

  const startEditing = () => {
    setDraft({ name: pack.name, description: pack.description, cover: pack.cover })
    setDraftError(null)
    setEditing(true)
  }
  const saveDraft = async (event: React.FormEvent) => {
    event.preventDefault()
    const problem = checkPackName(draft.name)
    setDraftError(problem)
    if (problem) return
    const ok = await persist(
      {
        ...pack,
        name: draft.name.trim(),
        description: draft.description.trim(),
        cover: draft.cover,
      },
      'Pack enregistré.'
    )
    if (ok) setEditing(false)
  }

  const remove = async () => {
    setConfirmDelete(false)
    try {
      await deletePack(pack.id)
      toast.success(`Pack « ${pack.name} » supprimé ; ses extraits restent dans la banque.`)
      navigate('/packs')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible de supprimer le pack')
    }
  }

  return (
    <>
      <BackLink to="/packs" label="Éditeur" />
      <div className={styles.columns}>
        <section className={styles.side} aria-label="Le pack">
          {editing ? (
            <form className={styles.form} onSubmit={saveDraft}>
              <CoverFields
                name={draft.name}
                description={draft.description}
                cover={draft.cover}
                error={draftError}
                onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
              />
              <div className={styles.formActions}>
                <button
                  type="button"
                  className={`${ds.btn} ${ds.btnSecondary}`}
                  onClick={() => setEditing(false)}
                >
                  Annuler
                </button>
                <button type="submit" className={`${ds.btn} ${ds.btnPrimary}`} disabled={saving}>
                  Enregistrer
                </button>
              </div>
            </form>
          ) : (
            <>
              <PackCover cover={pack.cover} name={pack.name} size="lg" />
              <h1 className={styles.title}>{pack.name}</h1>
              {pack.description && <p className={styles.description}>{pack.description}</p>}
              <p className={styles.meta}>
                {playableCount > 0 ? describePackSize(playableCount) : 'Aucun extrait jouable'}
              </p>
              {themes.length > 0 && (
                <p className={styles.themes}>{themes.map(themeName).join(' · ')}</p>
              )}
              <div className={styles.heroActions}>
                <button
                  type="button"
                  className={`${ds.btn} ${ds.btnPrimary}`}
                  onClick={() => play(summary)}
                  disabled={playableCount === 0}
                >
                  <Play size={16} aria-hidden="true" />
                  Jouer ce pack
                </button>
                <button
                  type="button"
                  className={`${ds.btn} ${ds.btnSecondary}`}
                  onClick={startEditing}
                >
                  <Pencil size={16} aria-hidden="true" />
                  Modifier
                </button>
              </div>
              <button
                type="button"
                className={`${ds.btn} ${ds.btnTertiary} ${styles.deletePack}`}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={16} aria-hidden="true" />
                Supprimer le pack
              </button>
            </>
          )}
        </section>

        <section className={styles.content} aria-labelledby="pack-extracts">
          <div className={styles.contentHeader}>
            <h2 id="pack-extracts" className={styles.sectionTitle}>
              {pack.questions.length} extrait{pack.questions.length > 1 ? 's' : ''}
            </h2>
          </div>

          <div className={styles.search}>
            <Search size={16} aria-hidden="true" className={styles.searchIcon} />
            <input
              className={`iozy-field ${styles.searchInput}`}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ajouter des extraits : cherche une réponse ou un thème…"
              aria-label="Chercher un extrait à ajouter"
            />
          </div>
          {needle && (
            <ul className={styles.results} aria-label="Extraits à ajouter">
              {results.length === 0 && (
                <li className={styles.empty}>Aucun extrait de la banque ne correspond.</li>
              )}
              {results.slice(0, SEARCH_RESULTS_MAX).map((q) => (
                <li key={questionKey(q)} className={styles.row}>
                  <span className={styles.rowText}>
                    <span className={styles.rowAnswer}>{q.answer}</span>
                    <span className={styles.rowMeta}>
                      {categoriesOf(q).map(themeName).join(' · ')}
                    </span>
                  </span>
                  <button
                    type="button"
                    className={`${ds.btn} ${ds.btnSecondary}`}
                    onClick={() => add(q)}
                    disabled={saving}
                    aria-label={`Ajouter « ${q.answer} » au pack`}
                  >
                    <Plus size={16} aria-hidden="true" />
                    Ajouter
                  </button>
                </li>
              ))}
              {results.length > SEARCH_RESULTS_MAX && (
                <li className={styles.empty}>
                  Et {results.length - SEARCH_RESULTS_MAX} autres : précise la recherche.
                </li>
              )}
            </ul>
          )}

          {pack.missing.length > 0 && (
            <div className={styles.notice} role="note">
              <p>
                {pack.missing.length} extrait{pack.missing.length > 1 ? 's' : ''} du pack{' '}
                {pack.missing.length > 1 ? 'sont' : 'est'} à la corbeille ou supprimé
                {pack.missing.length > 1 ? 's' : ''}.
              </p>
              <button
                type="button"
                className={`${ds.btn} ${ds.btnTertiary}`}
                onClick={() =>
                  persist(
                    {
                      ...pack,
                      questionIds: pack.questionIds.filter((k) => !pack.missing.includes(k)),
                    },
                    'Le pack ne garde que les extraits présents.'
                  )
                }
              >
                Les retirer du pack
              </button>
            </div>
          )}

          {pack.questions.length === 0 ? (
            <p className={styles.empty}>
              Ce pack est vide : cherche des extraits ci-dessus, ou{' '}
              <Link to="/packs/importer">importe une playlist</Link>.
            </p>
          ) : (
            <ul className={styles.list}>
              {pack.questions.map((q) => {
                const key = questionKey(q)
                const issue = issueByKey.get(key)
                return (
                  <li key={key} className={styles.row}>
                    <span className={styles.rowText}>
                      <span className={styles.rowAnswer}>{q.answer}</span>
                      <span className={styles.rowMeta}>
                        {[
                          categoriesOf(q).map(themeName).join(' · '),
                          describeDifficulty(difficulty[key]),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </span>
                    <span
                      className={`${styles.state} ${issue ? (issue.status === 'dead' ? styles.stateDead : styles.stateWarn) : ''}`}
                    >
                      {issue ? describeLinkIssue(issue) : 'OK'}
                    </span>
                    <Link
                      to={`/packs/importer?edit=${encodeURIComponent(key)}`}
                      className={`${ds.btn} ${ds.btnTertiary}`}
                      aria-label={`Modifier « ${q.answer} »`}
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      className={`${ds.btn} ${ds.btnTertiary}`}
                      onClick={() => removeKey(key, `« ${q.answer} »`)}
                      disabled={saving}
                      aria-label={`Retirer « ${q.answer} » du pack`}
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        isOpen={confirmDelete}
        title="Supprimer le pack ?"
        message={`« ${pack.name} » disparaît de la bibliothèque. Ses ${pack.questionIds.length} extraits restent dans la banque.`}
        confirmText="Supprimer le pack"
        cancelText="Annuler"
        variant="danger"
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
      {sheet}
    </>
  )
}
