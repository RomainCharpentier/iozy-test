import styles from '@/pages/LibraryPage/LibraryPage.module.scss'
import editor from '@/components/editor/Editor.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Check, CircleX, Clock, Send, X } from 'lucide-react'
import ExtractForm from '@/components/editor/ExtractForm'
import { emptyDraft, videoIdOf, type ExtractDraft } from '@/components/editor/extractDraft'
import VideoLinkField from '@/components/editor/VideoLinkField'
import { useAccount } from '@/lib/account/GameAccount'
import { useProfileLink } from '@/lib/account/profileLink'
import { artistNames } from '@/lib/questionFields'
import { isSongTheme } from '@/lib/game/modes'
import { twinsOf, type Row } from '@/lib/bank/rows'
import { Screen, WindowBody } from '@/pages/LibraryPage/SoundWindow'
import { VIDEO_MISSING, errorText } from '@/pages/LibraryPage/useLibrary'
import { libraryApi, type Proposal } from '@/services/libraryService'
import type { Category, CategoryInfo } from '@/types'
import { getYouTubeMetadata, getYouTubeThumbnailUrl } from '@/utils/youtube'

const STATUS = {
  pending: { label: 'En attente', Icon: Clock },
  accepted: { label: 'Ajouté', Icon: Check },
  refused: { label: 'Refusé', Icon: CircleX },
}

interface ProposeFormProps {
  infos: CategoryInfo[]
  /** Les sons du jeu, pour dire qu'il y est déjà */
  rows: Row[]
  /** Le thème où on était */
  theme?: Category
  onHear: (row: Row) => void
}

/** Proposer un son, qu'un éditeur ajoutera ou non, et suivre les siens. Il faut un compte. */
export default function ProposeForm({ infos, rows, theme, onHear }: ProposeFormProps) {
  const account = useAccount()
  const loginState = useProfileLink(true)
  const empty = (ids: Category[]): ExtractDraft => ({
    ...emptyDraft(),
    mediaUrl: '',
    categories: ids,
  })
  const [draft, setDraft] = useState(() => empty(theme ? [theme] : []))
  const [mine, setMine] = useState<Proposal[]>([])
  const [sending, setSending] = useState(false)
  const change = (patch: Partial<ExtractDraft>) => setDraft((all) => ({ ...all, ...patch }))

  const signedIn = !!account
  useEffect(() => {
    if (signedIn) libraryApi.mine().then(setMine, (error) => toast.error(errorText(error)))
  }, [signedIn])

  const { mediaUrl = '', answer } = draft
  const [category = ''] = draft.categories
  const artist = draft.fields.artist ?? ''
  const videoId = videoIdOf(mediaUrl.trim())
  const isSong = category !== '' && isSongTheme(category)
  // La même vidéo, ou la même chanson ; une œuvre, elle, a souvent plusieurs sons
  const twins = twinsOf(
    {
      id: '',
      video: videoId ?? '-',
      title: isSong && artist.trim() ? answer.trim() : '',
      artists: artistNames(artist),
      themes: draft.categories,
    },
    rows,
    infos
  )
  const twin = twins.find((row) => row.video === videoId) ?? twins[0]
  const ready =
    account &&
    videoId &&
    twin?.video !== videoId &&
    answer.trim() &&
    category &&
    (!isSong || artist.trim())

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!ready || sending) return
    setSending(true)
    try {
      if (!(await getYouTubeMetadata(mediaUrl.trim()))) {
        toast.error(VIDEO_MISSING)
        return
      }
      const proposal = { mediaUrl, answer, category }
      const sent = await libraryApi.propose(isSong ? { ...proposal, artist } : proposal)
      setMine((all) => [sent, ...all])
      setDraft(empty([category]))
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
    <WindowBody
      title="Proposer un son"
      theme={category || theme}
      onSubmit={(event) => void submit(event)}
      left={
        <>
          <Screen videoId={videoId} />
          {account && (
            <VideoLinkField
              value={mediaUrl}
              onChange={(url) => change({ mediaUrl: url })}
              twin={twin}
              onHear={onHear}
              autoFocus
            />
          )}
        </>
      }
      right={
        <fieldset className={styles.fields} disabled={!account}>
          <ExtractForm part="proposal" draft={draft} onChange={change} categories={infos} />
        </fieldset>
      }
      below={
        mine.length > 0 && (
          <div className={styles.mine}>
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
          </div>
        )
      }
      foot={
        account ? (
          <button
            type="submit"
            className={`${ds.btn} ${ds.btnPrimary}`}
            disabled={!ready || sending}
          >
            <Send size={18} aria-hidden="true" />
            Proposer
          </button>
        ) : (
          <>
            <p>Il faut un compte pour proposer un son</p>
            <Link to="/profil" state={loginState} className={`${ds.btn} ${ds.btnPrimary}`}>
              Connexion
            </Link>
          </>
        )
      }
    />
  )
}
