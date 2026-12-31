import styles from '@/pages/LibraryPage/ProposePage.module.scss'
import browse from '@/styles/shared/Browse.module.scss'
import editor from '@/components/editor/Editor.module.scss'
import page from '@/pages/ProfilePage/ui/PlayerPage.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, Check, CircleX, Clock, Library, Send, X } from 'lucide-react'
import EmptyState from '@/components/common/EmptyState'
import ArtistInput from '@/components/editor/ArtistInput'
import ExtractPreview from '@/components/editor/ExtractPreview'
import { ThemeChips } from '@/components/editor/ExtractForm'
import { emptyDraft, videoIdOf } from '@/components/editor/extractDraft'
import { useAccount } from '@/lib/account/GameAccount'
import { useProfileLink } from '@/lib/account/profileLink'
import { isSongTheme } from '@/lib/game/modes'
import { loadCategories } from '@/services/categoryService'
import { libraryApi, oneOf, type Proposal } from '@/services/libraryService'
import { DEFAULT_CATEGORIES, type CategoryInfo } from '@/types'
import { getYouTubeMetadata, getYouTubeThumbnailFromUrl } from '@/utils/youtube'

const EMPTY = { mediaUrl: '', answer: '', artist: '', category: '' }

const STATUS = {
  pending: { label: 'En attente', Icon: Clock },
  accepted: { label: 'Ajouté', Icon: Check },
  refused: { label: 'Refusé', Icon: CircleX },
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : 'Le serveur ne répond pas.'

/** `/bibliotheque/proposer` : proposer un son (un éditeur l'ajoutera ou non), et suivre les siens. */
export default function ProposePage() {
  const account = useAccount()
  const loginState = useProfileLink(true)
  useEffect(() => {
    document.title = 'Proposer un son · IozyTest'
  }, [])

  return (
    <div className={browse.screen}>
      <header className={browse.head}>
        <Link
          to="/bibliotheque"
          className={page.iconBtn}
          aria-label="Bibliothèque"
          title="Bibliothèque"
        >
          <ArrowLeft size={22} aria-hidden="true" />
        </Link>
        <h1 className={browse.title}>Proposer un son</h1>
      </header>
      {account ? (
        <Propose />
      ) : (
        <EmptyState
          icon={Library}
          title="Il faut un compte pour proposer un son"
          action={
            <Link to="/profil" state={loginState} className={`${ds.btn} ${ds.btnPrimary}`}>
              Connexion
            </Link>
          }
        />
      )}
    </div>
  )
}

function Propose() {
  const [infos, setInfos] = useState<CategoryInfo[]>(DEFAULT_CATEGORIES)
  const [known, setKnown] = useState<Set<string>>(new Set())
  const [mine, setMine] = useState<Proposal[]>([])
  const [form, setForm] = useState(EMPTY)
  const [sending, setSending] = useState(false)
  const change = (patch: Partial<typeof EMPTY>) => setForm((current) => ({ ...current, ...patch }))

  useEffect(() => {
    void loadCategories().then((list) => list.length > 0 && setInfos(list))
    libraryApi.mine().then(setMine, (error) => toast.error(messageOf(error)))
    // Le serveur revérifie : sans réponse, le doublon se dit seulement à l'envoi
    libraryApi.works().then(
      (works) => setKnown(new Set(works.flatMap((w) => w.sounds.map((s) => s.video)))),
      () => undefined
    )
  }, [])

  const videoId = videoIdOf(form.mediaUrl.trim())
  const linkError = !form.mediaUrl.trim()
    ? null
    : !videoId
      ? 'Lien YouTube invalide.'
      : known.has(videoId)
        ? 'Ce son est déjà dans la bibliothèque.'
        : null
  const isSong = form.category !== '' && isSongTheme(form.category)
  const ready =
    videoId && !linkError && form.answer.trim() && form.category && (!isSong || form.artist.trim())
  const preview = useMemo(
    () => ({ ...emptyDraft(), categories: form.category ? [form.category] : [] }),
    [form.category]
  )

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!ready || sending) return
    setSending(true)
    try {
      if (!(await getYouTubeMetadata(form.mediaUrl.trim()))) {
        toast.error('Vidéo introuvable, ou interdite hors de YouTube.')
        return
      }
      const { artist, ...proposal } = form
      const sent = await libraryApi.propose(isSong ? { ...proposal, artist } : proposal)
      setMine((all) => [sent, ...all])
      setForm(EMPTY)
      toast.success(`« ${sent.answer} » est proposé.`)
    } catch (error) {
      toast.error(messageOf(error))
    } finally {
      setSending(false)
    }
  }

  const withdraw = async ({ id }: Proposal) => {
    try {
      await libraryApi.withdraw(id)
      setMine((all) => all.filter((p) => p.id !== id))
    } catch (error) {
      toast.error(messageOf(error))
      // Traitée entre-temps : la liste dit comment
      libraryApi.mine().then(setMine, () => undefined)
    }
  }

  return (
    <>
      <div className={styles.columns}>
        <form className={`${browse.panel} ${styles.form}`} onSubmit={submit}>
          <Field label="Lien YouTube" error={linkError}>
            {(field) => (
              <input
                {...field}
                type="url"
                inputMode="url"
                value={form.mediaUrl}
                onFocus={(e) => e.target.select()}
                onChange={(e) => change({ mediaUrl: e.target.value })}
              />
            )}
          </Field>
          <ThemeChips
            categories={infos}
            selected={form.category ? [form.category] : []}
            onChange={(ids) => change({ category: ids.at(-1) ?? '' })}
          />
          <Field label="Titre">
            {(field) => (
              <input
                {...field}
                type="text"
                maxLength={200}
                value={form.answer}
                onChange={(e) => change({ answer: e.target.value })}
              />
            )}
          </Field>
          {isSong && (
            <Field label="Artiste">
              {(field) => (
                <ArtistInput
                  id={field.id}
                  label="Artiste"
                  value={form.artist}
                  onChange={(artist) => change({ artist })}
                />
              )}
            </Field>
          )}
          <button
            type="submit"
            className={`${ds.btn} ${ds.btnPrimary} ${ds.btnLarge}`}
            disabled={!ready || sending}
          >
            <Send size={18} aria-hidden="true" />
            Proposer
          </button>
        </form>
        <div className={styles.video} data-empty={!videoId || undefined}>
          <ExtractPreview key={videoId} videoId={videoId} draft={preview} />
        </div>
      </div>
      {mine.length > 0 && (
        <>
          <h2 className={browse.subtitle}>Mes propositions</h2>
          <ul className={styles.mine}>
            {mine.map((proposal) => {
              const { label, Icon } = STATUS[proposal.status]
              return (
                <li key={proposal.id} data-testid="proposal">
                  <img src={getYouTubeThumbnailFromUrl(proposal.mediaUrl) ?? ''} alt="" />
                  <span className={styles.what}>
                    <b>{proposal.answer}</b>
                    <small>{proposal.artist ?? oneOf(proposal.category, infos)}</small>
                  </span>
                  <span className={styles.status} data-status={proposal.status}>
                    <Icon size={16} aria-hidden="true" />
                    {label}
                  </span>
                  {proposal.status === 'pending' && (
                    <button
                      type="button"
                      className={styles.withdraw}
                      onClick={() => void withdraw(proposal)}
                      aria-label={`Retirer « ${proposal.answer} »`}
                      title="Retirer"
                    >
                      <X size={17} aria-hidden="true" />
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}
    </>
  )
}

interface FieldInput {
  id: string
  className: string
  autoComplete: 'off'
  'aria-invalid'?: true
  'aria-describedby'?: string
}

/** Un champ de la fiche d'extrait : son nom, et ce qui ne va pas */
function Field({
  label,
  error,
  children,
}: {
  label: string
  error?: string | null
  children: (field: FieldInput) => React.ReactNode
}) {
  const id = `propose-${label.toLowerCase().replace(/\W+/g, '-')}`
  return (
    <div className={editor.field}>
      <label htmlFor={id} className={editor.label}>
        {label}
      </label>
      {children({
        id,
        className: editor.input,
        autoComplete: 'off',
        ...(error ? { 'aria-invalid': true, 'aria-describedby': `${id}-error` } : {}),
      })}
      {error && (
        <small id={`${id}-error`} role="alert" className={editor.fieldError}>
          {error}
        </small>
      )}
    </div>
  )
}
