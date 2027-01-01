import styles from '@/pages/LibraryPage/LibraryPage.module.scss'
import editor from '@/components/editor/Editor.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useState, type FormEvent } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Check, CircleX, Clock, Link2, Play, Send, X } from 'lucide-react'
import ArtistInput from '@/components/editor/ArtistInput'
import { ThemeChips } from '@/components/editor/ExtractForm'
import { videoIdOf } from '@/components/editor/extractDraft'
import { useReturnFocus } from '@/hooks/useReturnFocus'
import { useAccount } from '@/lib/account/GameAccount'
import { useProfileLink } from '@/lib/account/profileLink'
import { artistNames } from '@/lib/questionFields'
import { isSongTheme } from '@/lib/game/modes'
import { twinsOf, type Row } from '@/lib/bank/rows'
import { VIDEO_MISSING, errorText } from '@/pages/LibraryPage/useLibrary'
import { libraryApi, type Proposal } from '@/services/libraryService'
import type { Category, CategoryInfo } from '@/types'
import { getYouTubeMetadata, getYouTubeThumbnailUrl } from '@/utils/youtube'

const STATUS = {
  pending: { label: 'En attente', Icon: Clock },
  accepted: { label: 'Ajouté', Icon: Check },
  refused: { label: 'Refusé', Icon: CircleX },
}

interface ProposeDialogProps {
  infos: CategoryInfo[]
  /** Les sons du jeu, pour dire qu'il y est déjà */
  rows: Row[]
  /** Le thème où on était */
  theme?: Category
  onHear: (row: Row) => void
  onClose: () => void
}

/** Proposer un son, qu'un éditeur ajoutera ou non, et suivre les siens */
export default function ProposeDialog(props: ProposeDialogProps) {
  const account = useAccount()
  const loginState = useProfileLink(true)
  const returnFocus = useReturnFocus()
  return (
    <Dialog.Root open onOpenChange={(open) => !open && props.onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay}>
          <Dialog.Content
            className={styles.dialog}
            data-small={account ? undefined : true}
            aria-describedby={undefined}
            {...returnFocus}
          >
            <header>
              <Dialog.Title>Proposer un son</Dialog.Title>
              <Dialog.Close className={editor.iconButton} aria-label="Fermer">
                <X size={20} aria-hidden="true" />
              </Dialog.Close>
            </header>
            {account ? (
              <Propose {...props} />
            ) : (
              <footer>
                <p>Il faut un compte pour proposer un son</p>
                <Link to="/profil" state={loginState} className={`${ds.btn} ${ds.btnPrimary}`}>
                  Connexion
                </Link>
              </footer>
            )}
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Propose({ infos, rows, theme, onHear }: ProposeDialogProps) {
  const empty = { mediaUrl: '', answer: '', artist: '', category: theme ?? '' }
  const [form, setForm] = useState(empty)
  const [mine, setMine] = useState<Proposal[]>([])
  const [sending, setSending] = useState(false)
  const change = (patch: Partial<typeof empty>) => setForm((current) => ({ ...current, ...patch }))

  useEffect(() => {
    libraryApi.mine().then(setMine, (error) => toast.error(errorText(error)))
  }, [])

  const videoId = videoIdOf(form.mediaUrl.trim())
  const isSong = form.category !== '' && isSongTheme(form.category)
  // La même vidéo, ou la même chanson ; une œuvre, elle, a souvent plusieurs sons
  const twins = twinsOf(
    {
      id: '',
      video: videoId ?? '-',
      title: isSong && form.artist.trim() ? form.answer.trim() : '',
      artists: artistNames(form.artist),
      themes: form.category ? [form.category] : [],
    },
    rows,
    infos
  )
  const twin = twins.find((row) => row.video === videoId) ?? twins[0]
  const linkError = form.mediaUrl.trim() && !videoId ? 'Lien YouTube invalide.' : null
  const ready =
    videoId &&
    twin?.video !== videoId &&
    form.answer.trim() &&
    form.category &&
    (!isSong || form.artist.trim())

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!ready || sending) return
    setSending(true)
    try {
      if (!(await getYouTubeMetadata(form.mediaUrl.trim()))) {
        toast.error(VIDEO_MISSING)
        return
      }
      const { artist, ...proposal } = form
      const sent = await libraryApi.propose(isSong ? { ...proposal, artist } : proposal)
      setMine((all) => [sent, ...all])
      setForm({ ...empty, category: form.category })
      toast.success(`« ${sent.answer} » proposé`)
    } catch (error) {
      toast.error(errorText(error))
    } finally {
      setSending(false)
    }
  }

  const withdraw = async ({ id }: Proposal) => {
    try {
      await libraryApi.withdraw(id)
      setMine((all) => all.filter((p) => p.id !== id))
    } catch (error) {
      toast.error(errorText(error))
      // Traitée entre-temps : la liste dit comment
      libraryApi.mine().then(setMine, () => undefined)
    }
  }

  return (
    <div className={styles.propose}>
      <form className={editor.form} onSubmit={(event) => void submit(event)}>
        <div className={editor.field}>
          <label htmlFor="propose-url" className={editor.label}>
            Lien YouTube
          </label>
          <input
            id="propose-url"
            type="url"
            inputMode="url"
            className={editor.input}
            value={form.mediaUrl}
            autoComplete="off"
            aria-invalid={!!linkError}
            aria-describedby={linkError ? 'propose-error' : undefined}
            onFocus={(event) => event.target.select()}
            onChange={(event) => change({ mediaUrl: event.target.value })}
          />
          {linkError && (
            <small id="propose-error" role="alert" className={editor.fieldError}>
              {linkError}
            </small>
          )}
        </div>
        <ThemeChips
          categories={infos}
          selected={form.category ? [form.category] : []}
          onChange={(ids) => change({ category: ids.at(-1) ?? '' })}
        />
        <div className={editor.field}>
          <label htmlFor="propose-title" className={editor.label}>
            Titre
          </label>
          <input
            id="propose-title"
            type="text"
            maxLength={200}
            className={editor.input}
            value={form.answer}
            autoComplete="off"
            onChange={(event) => change({ answer: event.target.value })}
          />
        </div>
        {isSong && (
          <div className={editor.field}>
            <label htmlFor="propose-artist" className={editor.label}>
              Artiste
            </label>
            <ArtistInput
              id="propose-artist"
              label="Artiste"
              value={form.artist}
              onChange={(artist) => change({ artist })}
            />
          </div>
        )}
        {twin && (
          <div className={styles.twins} role="status">
            <b>Déjà dans la bibliothèque</b>
            <button
              type="button"
              className={`${ds.btn} ${ds.btnSecondary}`}
              onClick={() => onHear(twin)}
              aria-label={`Écouter ${twin.title}`}
            >
              <Play size={16} fill="currentColor" aria-hidden="true" />
              {twin.title}
            </button>
          </div>
        )}
        <footer>
          <button
            type="submit"
            className={`${ds.btn} ${ds.btnPrimary}`}
            disabled={!ready || sending}
          >
            <Send size={18} aria-hidden="true" />
            Proposer
          </button>
        </footer>
      </form>
      <div className={styles.mine}>
        <span className={styles.proposed} data-empty={!videoId || undefined}>
          {videoId ? (
            <img src={getYouTubeThumbnailUrl(videoId)} alt="" />
          ) : (
            <Link2 size={30} aria-hidden="true" />
          )}
        </span>
        {mine.length > 0 && (
          <>
            <h3>Mes propositions</h3>
            <ul>
              {mine.map((proposal) => {
                const { label, Icon } = STATUS[proposal.status]
                return (
                  <li key={proposal.id} data-testid="proposal">
                    <img src={getYouTubeThumbnailUrl(videoIdOf(proposal.mediaUrl) ?? '')} alt="" />
                    <span>
                      <b>{proposal.answer}</b>
                      <small data-status={proposal.status}>
                        <Icon size={15} aria-hidden="true" />
                        {label}
                      </small>
                    </span>
                    {proposal.status === 'pending' && (
                      <button
                        type="button"
                        className={editor.iconButton}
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
      </div>
    </div>
  )
}
