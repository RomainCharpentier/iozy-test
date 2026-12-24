import ThemeIcon from '@/components/common/ThemeIcon'
import styles from '@/pages/EditorPage/VideoImportPage.module.scss'
import { parseAliases } from '@/lib/questionAliases'
import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ExternalLink, Loader2, Plus, Trash2, TriangleAlert } from 'lucide-react'
import ds from '@/styles/shared/DesignSystem.module.scss'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import BackLink from '@/components/common/BackLink'
import SectionHeader from '@/components/common/SectionHeader'
import AnswerSuggestions from '@/components/editor/AnswerSuggestions'
import ExtractRangePicker from '@/components/editor/ExtractRangePicker'
import QuestionFieldsEditor, {
  type KnownFieldValues,
} from '@/components/editor/QuestionFieldsEditor'
import {
  FIELD_DEFS,
  buildQuestionFields,
  cleanFields,
  composeHint,
  fieldKindFor,
  type FieldKind,
} from '@/lib/questionFields'
import {
  isYouTubePlaylistUrl,
  isYouTubeUrl,
  getPlaylistVideos,
  getYouTubeMetadata,
  extractYouTubeId,
  extractYouTubeStartTime,
  looksStill,
} from '@/utils/youtube'
import {
  formatTimecode,
  getQuestionStartTime,
  isValidStartTime,
  normalizeStartTime,
  parseTimecode,
} from '@/utils/timecode'
import type { Category, CategoryInfo, Question } from '@/types'
import { loadCategories } from '@/services/categoryService'
import { QuestionService } from '@/services/questionService'
import { isConfidentProposal, proposeAnswers } from '@/services/extractService'

interface VideoWithAnswer {
  videoId: string
  videoUrl: string
  title: string
  thumbnailUrl: string
  answer: string
  hint?: string
  aliasesText: string // Autres réponses acceptées (A-02), une par ligne
  fields: Record<string, string> // Artiste, chanson, année… (lib/questionFields)
  guess: string[] // Clés de `fields` à deviner en partie
  startTimeText: string // Début de l'extrait saisi en « mm:ss » ou en secondes
  endTimeText: string // Fin de l'extrait, même format ; vide = jusqu'à la fin de la vidéo
  duration?: number // Durée lue par le lecteur de l'éditeur (secondes)
  still: boolean // Image fixe (pochette, paroles) : pas de manche à l'image
  selected: boolean
  /** Réponse proposée par l'aide en lot (A-10) : d'où elle vient, et si elle est sûre */
  proposal?: { source: string; sure: boolean }
}

/**
 * Fin de l'extrait saisie : undefined si vide, null si invalide (format, ou pas après
 * le début), sinon les secondes.
 */
function parseEndTime(video: Pick<VideoWithAnswer, 'startTimeText' | 'endTimeText'>) {
  if (!video.endTimeText.trim()) return undefined
  const end = parseTimecode(video.endTimeText)
  const start = parseTimecode(video.startTimeText) ?? 0
  return end !== null && end > start ? end : null
}

/**
 * Début de l'extrait proposé par défaut : le `t=` / `start=` de l'URL, sinon 0
 */
function defaultStartTimeText(url: string): string {
  return formatTimecode(normalizeStartTime(extractYouTubeStartTime(url) ?? 0))
}

/** Les fenêtres de confirmation : l'action dans le titre et dans le bouton (UX-14) */
const CONFIRM_COPY = {
  replace: { title: 'Remplacer les vidéos chargées ?', action: 'Remplacer' },
  replaceVideo: { title: 'Remplacer cette vidéo ?', action: 'Remplacer' },
  remove: { title: 'Retirer cette vidéo ?', action: 'Retirer' },
  clear: { title: 'Effacer la liste ?', action: 'Effacer' },
  import: { title: 'Importer sans ces vidéos ?', action: 'Importer' },
} as const

/** « Autres réponses acceptées » : un exemple du genre coché, pas une valeur toute faite (UX-33) */
const ALIAS_EXAMPLES: Record<FieldKind, string> = {
  song: 'ex. Billie Jean\nBilly Jean',
  anime: 'ex. Attack on Titan\nL’Attaque des Titans',
  series: 'ex. La casa de papel\nMoney Heist',
  film: 'ex. Le Seigneur des anneaux\nThe Lord of the Rings',
  game: 'ex. Pokémon Rouge\nPokemon Red',
  other: 'ex. un autre titre\nune autre orthographe',
}

export default function VideoImportPage() {
  const navigate = useNavigate()
  // `?edit=<id>` : la même page modifie une question existante au lieu d'en ajouter
  const [searchParams] = useSearchParams()
  const editId = searchParams.get('edit')
  const [originalQuestion, setOriginalQuestion] = useState<Question | null>(null)
  const isEditing = editId !== null

  const [videoUrl, setVideoUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [videos, setVideos] = useState<VideoWithAnswer[]>([])
  const [categories, setCategories] = useState<CategoryInfo[]>([])
  const [selectedCategories, setSelectedCategories] = useState<Category[]>([])
  const [isPlaylist, setIsPlaylist] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  // Import en lot (A-10) : réponses proposées d'un coup
  const [isProposing, setIsProposing] = useState(false)
  const [proposedFor, setProposedFor] = useState<string | null>(null)
  const [importProgress, setImportProgress] = useState({ current: 0, total: 0 })

  // États pour les confirmations
  const [confirmState, setConfirmState] = useState<{
    type: 'replace' | 'replaceVideo' | 'remove' | 'import' | 'clear' | null
    message: string
    onConfirm: () => void
  }>({ type: null, message: '', onConfirm: () => {} })
  // Lien vide ou qui n'est pas YouTube : dit sous le champ, pas dans un toast (UX-24)
  const [urlError, setUrlError] = useState<string | null>(null)

  useEffect(() => {
    loadCategoriesList()
  }, [])

  const loadCategoriesList = async () => {
    try {
      const cats = await loadCategories()
      setCategories(cats)
    } catch (error) {
      console.error('Erreur lors du chargement des catégories:', error)
      toast.error('Erreur lors du chargement des catégories')
    }
  }

  // Mode modification : charge la question et l'affiche dans le même formulaire que l'ajout
  useEffect(() => {
    if (editId === null) return
    let cancelled = false
    const load = async () => {
      try {
        const all = await QuestionService.getAllQuestions()
        const question = all.find((q) => (q.id || q.mediaUrl) === editId || q.mediaUrl === editId)
        if (!question) {
          toast.error('Question introuvable')
          navigate('/editeur', { replace: true })
          return
        }
        const videoId = extractYouTubeId(question.mediaUrl)
        if (!isYouTubeUrl(question.mediaUrl) || !videoId) {
          toast.error('Seules les questions YouTube se modifient ici')
          navigate('/editeur', { replace: true })
          return
        }
        // Le titre et la vignette ne servent qu'à reconnaître la vidéo : sans eux, on se débrouille
        const metadata = await getYouTubeMetadata(question.mediaUrl).catch(() => null)
        if (cancelled) return
        setOriginalQuestion(question)
        setSelectedCategories(
          Array.isArray(question.category) ? question.category : [question.category]
        )
        setIsPlaylist(false)
        setVideos([
          {
            videoId,
            videoUrl: question.mediaUrl,
            title: metadata?.title || question.answer,
            thumbnailUrl: metadata?.thumbnailUrl || '',
            answer: question.answer,
            hint: question.hint,
            aliasesText: (question.aliases ?? []).join('\n'),
            fields: { ...question.fields },
            guess: [...(question.guess ?? [])],
            startTimeText: formatTimecode(getQuestionStartTime(question)),
            endTimeText: isValidStartTime(question.endTime) ? formatTimecode(question.endTime) : '',
            duration: question.duration,
            still: question.still === true,
            selected: true,
          },
        ])
      } catch (error) {
        console.error('Erreur lors du chargement de la question:', error)
        toast.error('Erreur lors du chargement de la question')
        navigate('/editeur', { replace: true })
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [editId, navigate])

  // Fonction pour charger une vidéo/playlist
  const loadVideo = useCallback(
    async (url: string) => {
      if (!url.trim()) {
        return
      }

      if (!isYouTubeUrl(url)) {
        return
      }

      // Demander confirmation si on a déjà des vidéos
      if (videos.length > 0) {
        const isPlaylistUrl = isYouTubePlaylistUrl(url)
        const confirmMessage = isPlaylistUrl
          ? 'Les vidéos chargées et leurs réponses partent de la liste : la playlist les remplace.'
          : 'Les vidéos chargées et leurs réponses partent de la liste : cette vidéo les remplace.'
        setConfirmState({
          type: isPlaylistUrl ? 'replace' : 'replaceVideo',
          message: confirmMessage,
          onConfirm: () => {
            setConfirmState({ type: null, message: '', onConfirm: () => {} })
            loadVideoInternal(url)
          },
        })
        return
      }

      loadVideoInternal(url)
    },
    [videos]
  )

  const loadVideoInternal = useCallback(
    async (url: string) => {
      setLoading(true)
      try {
        const isPlaylistUrl = isYouTubePlaylistUrl(url)
        if (isPlaylistUrl) {
          // Mode playlist
          const playlistVideos = await getPlaylistVideos(url)

          if (playlistVideos.length === 0) {
            toast.error(
              'Cette playlist ne contient aucune vidéo ou est inaccessible. Vérifie qu’elle est publique.'
            )
            setLoading(false)
            return
          }

          const videosWithAnswers: VideoWithAnswer[] = playlistVideos.map((video) => ({
            ...video,
            answer: video.title,
            selected: true,
            still: looksStill(video.title),
            hint: undefined,
            fields: {},
            guess: [],
            startTimeText: defaultStartTimeText(video.videoUrl),
            endTimeText: '',
            aliasesText: '',
          }))

          setVideos(videosWithAnswers)
          // Le mode vient de ce qui a été chargé, pas du champ : il est vidé juste après,
          // et les cases de la playlist disparaissaient avec lui
          setIsPlaylist(true)
          setVideoUrl('') // Réinitialiser l'URL après chargement
          toast.success(`${playlistVideos.length} vidéo(s) chargée(s)`)
        } else {
          // Mode vidéo unique
          const metadata = await getYouTubeMetadata(url)
          if (!metadata) {
            toast.error(
              'Impossible de récupérer les informations de la vidéo. Vérifie que le lien est correct et que la vidéo est accessible.'
            )
            setLoading(false)
            return
          }

          // Vérifier les doublons (même si on remplace, on informe l'utilisateur)
          const existingVideo = videos.find((v) => v.videoId === metadata.videoId)
          if (existingVideo) {
            setLoading(false)
            setConfirmState({
              type: 'replaceVideo',
              message:
                'Elle est déjà dans la liste : la nouvelle remplace l’ancienne, avec sa réponse.',
              onConfirm: () => {
                setConfirmState({ type: null, message: '', onConfirm: () => {} })
                // Retirer l'ancienne vidéo et continuer
                setVideos((prev) => prev.filter((v) => v.videoId !== metadata.videoId))
                loadVideoInternal(url)
              },
            })
            return
          }

          const singleVideo: VideoWithAnswer = {
            videoId: metadata.videoId,
            videoUrl: url,
            title: metadata.title,
            thumbnailUrl: metadata.thumbnailUrl,
            // Vide : la suggestion la remplit dès qu'une catégorie est choisie
            answer: '',
            selected: true,
            still: looksStill(metadata.title),
            hint: undefined,
            fields: {},
            guess: [],
            startTimeText: defaultStartTimeText(url),
            endTimeText: '',
            aliasesText: '',
          }

          setVideos([singleVideo])
          setIsPlaylist(false)
          setVideoUrl('') // Réinitialiser l'URL après chargement
          toast.success('Vidéo chargée')
        }
      } catch (error) {
        console.error('Error loading video:', error)
        toast.error(error instanceof Error ? error.message : 'Erreur lors du chargement')
      } finally {
        setLoading(false)
      }
    },
    [videos]
  )

  // Charger automatiquement quand une URL YouTube valide est collée
  useEffect(() => {
    const trimmedUrl = videoUrl.trim()
    if (trimmedUrl && isYouTubeUrl(trimmedUrl) && !loading) {
      const timer = setTimeout(() => {
        loadVideo(trimmedUrl)
      }, 800) // 800ms debounce

      return () => clearTimeout(timer)
    }
  }, [videoUrl, loadVideo, loading])

  const handleLoadVideo = async () => {
    if (!videoUrl.trim()) {
      setUrlError('Colle le lien d’une vidéo ou d’une playlist YouTube.')
      return
    }

    if (!isYouTubeUrl(videoUrl)) {
      setUrlError(
        'Ce lien n’est pas une adresse YouTube. Exemple : https://www.youtube.com/watch?v=dQw4w9WgXcQ'
      )
      return
    }

    await loadVideo(videoUrl.trim())
  }

  const handleToggleVideo = (index: number) => {
    setVideos((prev) =>
      prev.map((video, i) => (i === index ? { ...video, selected: !video.selected } : video))
    )
  }

  const handleSelectAll = () => {
    setVideos((prev) => prev.map((video) => ({ ...video, selected: true })))
    toast.success('Toutes les vidéos sélectionnées')
  }

  const handleDeselectAll = () => {
    setVideos((prev) => prev.map((video) => ({ ...video, selected: false })))
    toast.success('Toutes les vidéos désélectionnées')
  }

  const updateVideo = (index: number, patch: Partial<VideoWithAnswer>) => {
    setVideos((prev) => prev.map((video, i) => (i === index ? { ...video, ...patch } : video)))
  }

  // Toute la playlist nommée d'un coup (A-10) : seules les réponses vides sont remplies,
  // jamais une saisie ; les références publiques sont « sûres », l'IA « à confirmer » (Q-07)
  const proposeAll = useCallback(async () => {
    if (videos.length === 0 || selectedCategories.length === 0) return
    setIsProposing(true)
    try {
      const proposals = await proposeAnswers(
        videos.map((v) => v.title),
        selectedCategories
      )
      let filled = 0
      setVideos((prev) =>
        prev.map((video, i) => {
          const proposal = proposals[i]
          if (!proposal || video.answer.trim()) return video
          filled += 1
          return {
            ...video,
            answer: proposal.answer,
            hint: video.hint || proposal.hint,
            proposal: { source: proposal.source, sure: isConfidentProposal(proposal) },
          }
        })
      )
      toast.success(
        filled > 0
          ? `Réponses proposées : relis celles « à confirmer ».`
          : 'Aucune réponse à proposer de plus.'
      )
    } finally {
      setIsProposing(false)
    }
  }, [videos, selectedCategories])

  useEffect(() => {
    if (!isPlaylist || isEditing || videos.length === 0 || selectedCategories.length === 0) return
    const key = `${videos[0].videoId}:${videos.length}:${selectedCategories.join(',')}`
    if (proposedFor === key) return
    setProposedFor(key)
    void proposeAll()
  }, [isPlaylist, isEditing, videos, selectedCategories, proposedFor, proposeAll])

  const handleRemoveVideo = (index: number) => {
    const video = videos[index]
    setConfirmState({
      type: 'remove',
      message: `« ${video.title} » et sa réponse partent de la liste. Rien n’est encore importé.`,
      onConfirm: () => {
        setConfirmState({ type: null, message: '', onConfirm: () => {} })
        setVideos((prev) => prev.filter((_, i) => i !== index))
        toast.success('Vidéo retirée')
      },
    })
  }

  const handleImport = async () => {
    if (selectedCategories.length === 0) {
      toast.error('Choisis au moins une catégorie.')
      return
    }

    const videosToImport = selectedVideos

    if (isEditing && videosToImport.length === 0) {
      toast.error('La réponse est obligatoire')
      return
    }

    if (videosToImport.length === 0) {
      toast.error('Choisis au moins une vidéo qui a une réponse.')
      return
    }

    const invalidStartTime = videosToImport.find((v) => parseTimecode(v.startTimeText) === null)
    if (invalidStartTime) {
      toast.error(`Début de l'extrait invalide pour "${invalidStartTime.title}"`)
      return
    }
    const invalidEndTime = videosToImport.find((v) => parseEndTime(v) === null)
    if (invalidEndTime) {
      toast.error(`Fin de l'extrait invalide pour "${invalidEndTime.title}"`)
      return
    }

    if (originalQuestion) {
      performSave(originalQuestion, videosToImport[0])
      return
    }

    // Avertir si certaines vidéos sélectionnées n'ont pas de réponse
    if (videosWithoutAnswer > 0) {
      const confirmMessage = `${videosWithoutAnswer} vidéo(s) sélectionnée(s) n'ont pas de réponse et ne seront pas importées. Continuer l'import de ${videosToImport.length} vidéo(s) ?`
      setConfirmState({
        type: 'import',
        message: confirmMessage,
        onConfirm: () => {
          setConfirmState({ type: null, message: '', onConfirm: () => {} })
          performImport(videosToImport)
        },
      })
      return
    }

    performImport(videosToImport)
  }

  // Genre des champs d'après les catégories cochées (catégories créées par l'utilisateur comprises)
  const fieldKind = useMemo(
    () => fieldKindFor(selectedCategories.map((id) => categories.find((c) => c.id === id) ?? id)),
    [selectedCategories, categories]
  )

  // Champs et clés « à deviner » enregistrés (aucun en playlist : les titres seuls)
  const fieldsToSave = (video: VideoWithAnswer) =>
    isPlaylist ? {} : buildQuestionFields(fieldKind, video.fields, video.guess)

  // Indice laissé vide : composé avec les champs qui ne sont pas à deviner
  const finalHint = (video: VideoWithAnswer): string | undefined => {
    if (video.hint?.trim()) return video.hint
    if (isPlaylist) return undefined
    const saved = fieldsToSave(video)
    return (
      composeHint(cleanFields(saved.fields), saved.guess ?? [], FIELD_DEFS[fieldKind]) || undefined
    )
  }

  // Valeurs déjà présentes dans la banque, proposées dans les champs (avec leur nombre)
  const [knownValues, setKnownValues] = useState<KnownFieldValues>({})
  useEffect(() => {
    let cancelled = false
    const loadKnownValues = async () => {
      try {
        const all = await QuestionService.getAllQuestions()
        if (cancelled || !Array.isArray(all)) return
        const counts: Record<string, Map<string, number>> = {}
        for (const q of all) {
          for (const [key, value] of Object.entries(q.fields ?? {})) {
            const map = (counts[key] ??= new Map())
            map.set(value, (map.get(value) ?? 0) + 1)
          }
        }
        setKnownValues(
          Object.fromEntries(
            Object.entries(counts).map(([key, map]) => [
              key,
              [...map]
                .map(([value, count]) => ({ value, count }))
                .sort((a, b) => b.count - a.count),
            ])
          )
        )
      } catch {
        // Les suggestions de valeurs ne sont qu'une aide : le formulaire marche sans
      }
    }
    void loadKnownValues()
    return () => {
      cancelled = true
    }
  }, [])

  // Une proposition choisie : réponse, indice et champs trouvés (sans écraser ce qui est saisi)
  const pickSuggestion = (
    index: number,
    answer: string,
    hint?: string,
    fields?: Record<string, string>
  ) => {
    setVideos((prev) =>
      prev.map((video, i) => {
        if (i !== index) return video
        const merged = { ...video.fields }
        const guess = [...video.guess]
        for (const def of FIELD_DEFS[fieldKind]) {
          const found = fields?.[def.key]
          if (!found || merged[def.key]?.trim()) continue
          merged[def.key] = found
          if (def.guessByDefault && !guess.includes(def.key)) guess.push(def.key)
        }
        return { ...video, answer, hint, fields: merged, guess }
      })
    )
  }

  // Enregistre la question modifiée : même identité, les champs du formulaire en plus
  const performSave = async (original: Question, video: VideoWithAnswer) => {
    setIsImporting(true)
    try {
      const endTime = parseEndTime(video)
      // Champs et fin de l'extrait : repartent du formulaire (retirés s'ils sont vidés)
      const {
        endTime: _oldEnd,
        fields: _oldFields,
        guess: _oldGuess,
        aliases: _oldAliases,
        still: _oldStill,
        ...rest
      } = original
      const aliases = parseAliases(video.aliasesText, video.answer)
      const updated: Question = {
        ...rest,
        category: selectedCategories.length === 1 ? selectedCategories[0] : selectedCategories,
        answer: video.answer,
        hint: finalHint(video),
        ...(aliases.length > 0 ? { aliases } : {}),
        ...fieldsToSave(video),
        startTime: parseTimecode(video.startTimeText) ?? 0,
        ...(endTime ? { endTime } : {}),
        ...((video.duration ?? original.duration)
          ? { duration: (video.duration ?? original.duration) as number }
          : {}),
        ...(video.still ? { still: true } : {}),
      }
      await QuestionService.updateQuestion(original.id || original.mediaUrl, updated)
      navigate('/editeur', { state: { updated: true } })
    } catch (error) {
      console.error('Error updating question:', error)
      // Modifiée ailleurs (autre onglet, autre éditeur) depuis l'ouverture : on ne l'écrase
      // pas (A-09). La saisie reste dans le formulaire, à recopier après rechargement.
      if (QuestionService.isConflict(error)) {
        toast.error('Cette question a été modifiée ailleurs entre-temps.', {
          description:
            'Rien n’a été écrasé. Recharge pour partir de la dernière version (copie ta saisie avant).',
          duration: 20000,
          action: { label: 'Recharger', onClick: () => window.location.reload() },
        })
        return
      }
      toast.error(
        error instanceof Error
          ? error.message.includes('Failed to fetch')
            ? 'Erreur de connexion au serveur. Vérifie ta connexion internet.'
            : error.message
          : 'Erreur inconnue lors de la mise à jour de la question'
      )
    } finally {
      setIsImporting(false)
    }
  }

  const performImport = async (videosToImport: VideoWithAnswer[]) => {
    setIsImporting(true)
    setImportProgress({ current: 0, total: videosToImport.length })

    try {
      const imported = new Set<string>()

      for (let i = 0; i < videosToImport.length; i++) {
        const video = videosToImport[i]
        setImportProgress({ current: i + 1, total: videosToImport.length })

        try {
          // Le serveur donne l'identifiant (A-09) : deux plages d'une vidéo sont deux extraits
          const newQuestion: Question = {
            category: selectedCategories.length === 1 ? selectedCategories[0] : selectedCategories,
            type: 'video' as const,
            mediaUrl: video.videoUrl,
            answer: video.answer,
            hint: finalHint(video),
            ...(parseAliases(video.aliasesText, video.answer).length > 0
              ? { aliases: parseAliases(video.aliasesText, video.answer) }
              : {}),
            ...fieldsToSave(video),
            startTime: parseTimecode(video.startTimeText) ?? 0,
            ...(parseEndTime(video) ? { endTime: parseEndTime(video) as number } : {}),
            ...(video.duration ? { duration: video.duration } : {}),
            ...(video.still ? { still: true } : {}),
          }
          await QuestionService.addQuestion(newQuestion)
          imported.add(video.videoUrl)
        } catch (error) {
          console.error(`Error importing video ${video.title}:`, error)
          // 409 à l'ajout : la vidéo est déjà dans la banque (le serveur dit laquelle)
          toast.error(
            QuestionService.isConflict(error) && error instanceof Error
              ? `« ${video.title} » n'est pas ajoutée. ${error.message}`
              : `Erreur lors de l'import de "${video.title}"`
          )
        }
      }

      if (imported.size > 0) toast.success(`${imported.size} question(s) importée(s)`)
      // Un échec garde la page : la saisie de ce qui n'est pas passé resterait perdue
      if (videosToImport.some((v) => !imported.has(v.videoUrl))) {
        setVideos((prev) => prev.filter((v) => !imported.has(v.videoUrl)))
        return
      }
      navigate('/editeur', { state: { imported: imported.size } })
    } catch (error) {
      console.error('Error importing videos:', error)
      const errorMessage =
        error instanceof Error
          ? error.message.includes('Failed to fetch')
            ? 'Erreur de connexion au serveur. Vérifie ta connexion internet.'
            : error.message
          : "Erreur inconnue lors de l'import"
      toast.error(errorMessage)
    } finally {
      setIsImporting(false)
      setImportProgress({ current: 0, total: 0 })
    }
  }

  const handleCancel = () => {
    navigate('/editeur')
  }

  const handleClearVideos = () => {
    if (videos.length > 0) {
      setConfirmState({
        type: 'clear',
        message: `${videos.length > 1 ? `Les ${videos.length} vidéos chargées` : 'La vidéo chargée'} et leurs réponses partent de la liste. Rien n’est encore importé.`,
        onConfirm: () => {
          setConfirmState({ type: null, message: '', onConfirm: () => {} })
          setVideos([])
          setIsPlaylist(false)
          setVideoUrl('')
          setSelectedCategories([])
          toast.success('Liste effacée')
        },
      })
    }
  }

  const toggleCategory = (category: Category) => {
    setSelectedCategories((prev) =>
      prev.includes(category) ? prev.filter((c) => c !== category) : [...prev, category]
    )
  }

  // Optimisations avec useMemo
  const proposalCounts = useMemo(
    () => ({
      sure: videos.filter((v) => v.answer.trim() && v.proposal?.sure).length,
      confirm: videos.filter((v) => v.answer.trim() && v.proposal && !v.proposal.sure).length,
    }),
    [videos]
  )
  const selectedVideosCount = useMemo(() => videos.filter((v) => v.selected).length, [videos])

  const selectedVideos = useMemo(
    () => videos.filter((v) => v.selected && v.answer.trim()),
    [videos]
  )

  const allSelected = useMemo(() => videos.length > 0 && videos.every((v) => v.selected), [videos])

  const noneSelected = useMemo(
    () => videos.length > 0 && videos.every((v) => !v.selected),
    [videos]
  )

  const videosWithoutAnswer = useMemo(
    () => videos.filter((v) => v.selected && !v.answer.trim()).length,
    [videos]
  )

  const categoriesField = (
    <div className={styles.field} role="group" aria-labelledby="video-import-categories-title">
      <span id="video-import-categories-title" className={styles.fieldLabel}>
        {isPlaylist ? 'Catégories (pour toutes les vidéos)' : 'Catégorie'}
      </span>
      <div className={styles.chips}>
        {categories.map((cat) => {
          const active = selectedCategories.includes(cat.id)
          return (
            <button
              key={cat.id}
              type="button"
              className={`${ds.chip} ${active ? ds.chipActive : ''} ${styles.chip}`}
              aria-pressed={active}
              onClick={() => toggleCategory(cat.id)}
            >
              <ThemeIcon categoryId={cat.id} />
              {cat.name}
            </button>
          )
        })}
      </div>
      {selectedCategories.length === 0 && isPlaylist && (
        <span className={styles.fieldHelp}>
          Choisis au moins une catégorie pour pouvoir importer.
        </span>
      )}
    </div>
  )

  const renderFields = (video: VideoWithAnswer, index: number) => {
    const fieldId = `video-${video.videoId}`
    const startTimeInvalid = parseTimecode(video.startTimeText) === null
    const endTimeInvalid = !startTimeInvalid && parseEndTime(video) === null
    return (
      <div className={styles.fields}>
        <div className={styles.field}>
          <label htmlFor={`${fieldId}-answer`} className={styles.fieldLabel}>
            {fieldKind === 'song'
              ? 'Titre'
              : fieldKind === 'other'
                ? 'Réponse'
                : 'Titre de l’œuvre'}
          </label>
          <input
            id={`${fieldId}-answer`}
            type="text"
            className={ds.input}
            value={video.answer}
            onChange={(e) => updateVideo(index, { answer: e.target.value, proposal: undefined })}
            placeholder="Ce que les joueurs doivent taper"
          />
          <AnswerSuggestions
            title={video.title}
            categories={selectedCategories}
            auto={!isPlaylist && !isEditing}
            answerEmpty={!video.answer.trim()}
            onPick={(answer, hint, fields) => pickSuggestion(index, answer, hint, fields)}
          />
        </div>

        {!isPlaylist && (
          <div className={styles.field}>
            <label htmlFor={`${fieldId}-aliases`} className={styles.fieldLabel}>
              Autres réponses acceptées <span className={styles.optional}>(une par ligne)</span>
            </label>
            <textarea
              id={`${fieldId}-aliases`}
              className={ds.input}
              rows={2}
              value={video.aliasesText}
              onChange={(e) => updateVideo(index, { aliasesText: e.target.value })}
              placeholder={ALIAS_EXAMPLES[fieldKind]}
            />
          </div>
        )}

        {!isPlaylist && (
          <QuestionFieldsEditor
            kind={fieldKind}
            fields={video.fields}
            guess={video.guess}
            known={knownValues}
            onChange={(fields, guess) => updateVideo(index, { fields, guess })}
          />
        )}

        <div className={styles.field}>
          <label htmlFor={`${fieldId}-hint`} className={styles.fieldLabel}>
            Indice <span className={styles.optional}>(facultatif)</span>
          </label>
          <input
            id={`${fieldId}-hint`}
            type="text"
            className={ds.input}
            value={video.hint || ''}
            onChange={(e) => updateVideo(index, { hint: e.target.value || undefined })}
            placeholder={
              !isPlaylist && FIELD_DEFS[fieldKind].length > 0
                ? 'Vide : composé avec les champs non devinés'
                : 'Ex. Anime · 2017 · Pierrot'
            }
          />
        </div>

        <div className={styles.fieldRow}>
          <div className={styles.field}>
            <label htmlFor={`${fieldId}-start`} className={styles.fieldLabel}>
              Début de l'extrait
            </label>
            <input
              id={`${fieldId}-start`}
              type="text"
              inputMode="numeric"
              className={ds.input}
              value={video.startTimeText}
              onChange={(e) => updateVideo(index, { startTimeText: e.target.value })}
              placeholder="0:00"
              aria-invalid={startTimeInvalid}
              aria-describedby={`${fieldId}-start-help`}
            />
            <span
              id={`${fieldId}-start-help`}
              className={startTimeInvalid ? styles.fieldError : styles.fieldHelp}
            >
              {startTimeInvalid ? 'Format attendu : mm:ss ou secondes.' : 'mm:ss'}
            </span>
          </div>

          <div className={styles.field}>
            <label htmlFor={`${fieldId}-end`} className={styles.fieldLabel}>
              Fin de l'extrait <span className={styles.optional}>(facultatif)</span>
            </label>
            <input
              id={`${fieldId}-end`}
              type="text"
              inputMode="numeric"
              className={ds.input}
              value={video.endTimeText}
              onChange={(e) => updateVideo(index, { endTimeText: e.target.value })}
              placeholder="Fin de la vidéo"
              aria-invalid={endTimeInvalid}
              aria-describedby={`${fieldId}-end-help`}
            />
            <span
              id={`${fieldId}-end-help`}
              className={endTimeInvalid ? styles.fieldError : styles.fieldHelp}
            >
              {endTimeInvalid ? 'Après le début, en mm:ss ou secondes.' : null}
            </span>
          </div>
        </div>

        <label className={styles.toggle}>
          <input
            type="checkbox"
            checked={video.still}
            onChange={(e) => updateVideo(index, { still: e.target.checked })}
          />
          Image fixe
        </label>
      </div>
    )
  }

  const renderVideoSummary = (video: VideoWithAnswer) => (
    <div className={styles.videoSummary}>
      <img src={video.thumbnailUrl} alt="" className={styles.videoThumbnail} />
      {renderVideoTitle(video)}
      {video.proposal && video.answer.trim() && (
        <span
          className={`${styles.proposal} ${video.proposal.sure ? styles.proposalSure : styles.proposalConfirm}`}
        >
          {video.proposal.sure
            ? `proposée par ${video.proposal.source}`
            : `à confirmer (${video.proposal.source})`}
        </span>
      )}
    </div>
  )

  const renderVideoTitle = (video: VideoWithAnswer) => (
    <div className={styles.videoTitleWrapper}>
      <span className={styles.videoTitle} title={video.title}>
        {video.title}
      </span>
      <a
        href={video.videoUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={styles.videoExternalLink}
        title="Ouvrir sur YouTube"
        aria-label="Ouvrir la vidéo sur YouTube"
      >
        <ExternalLink size={16} aria-hidden="true" />
      </a>
    </div>
  )

  return (
    <div className={styles.videoImportPage}>
      <header className={styles.videoImportHeader}>
        <BackLink to="/editeur" label="Éditeur" />
        <SectionHeader
          level={1}
          title={isEditing ? 'Modifier la question' : 'Importer depuis YouTube'}
        />
      </header>

      <div className={styles.videoImportContent}>
        {!isEditing && (
          <section className={styles.field}>
            <label htmlFor="youtube-url-input" className={styles.fieldLabel}>
              Lien d'une vidéo ou d'une playlist
            </label>
            <div className={styles.inputRow}>
              <input
                id="youtube-url-input"
                type="text"
                className={ds.input}
                value={videoUrl}
                onChange={(e) => {
                  setVideoUrl(e.target.value)
                  setUrlError(null)
                }}
                aria-invalid={!!urlError}
                aria-describedby={urlError ? 'youtube-url-error' : undefined}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !loading && videoUrl.trim()) {
                    e.preventDefault()
                    handleLoadVideo()
                  }
                }}
                placeholder="https://www.youtube.com/watch?v=…"
                disabled={loading}
              />
              <button
                type="button"
                className={`${ds.btn} ${ds.btnSecondary} ${ds.btnIcon}`}
                onClick={handleLoadVideo}
                disabled={loading || !videoUrl.trim()}
              >
                {loading ? (
                  <Loader2 size={18} className={styles.spinner} aria-hidden="true" />
                ) : (
                  <Plus size={18} aria-hidden="true" />
                )}
                {loading ? 'Chargement…' : 'Charger'}
              </button>
              {videos.length > 0 && (
                <button
                  type="button"
                  className={`${ds.btn} ${ds.btnTertiary} ${ds.btnIcon}`}
                  onClick={handleClearVideos}
                  title="Effacer toutes les vidéos chargées"
                >
                  <Trash2 size={18} aria-hidden="true" /> Effacer
                </button>
              )}
            </div>
            {urlError ? (
              <span id="youtube-url-error" className={styles.fieldError} role="alert">
                {urlError}
              </span>
            ) : null}
          </section>
        )}

        {isEditing && videos.length === 0 && (
          <p className={styles.fieldHelp} role="status">
            Chargement de la question…
          </p>
        )}

        {videos.length > 0 && !isPlaylist && (
          <section className={styles.singleCard} aria-label="Vidéo à importer">
            <div className={styles.videoSummary}>
              <ExtractRangePicker
                videoId={videos[0].videoId}
                startText={videos[0].startTimeText}
                endText={videos[0].endTimeText}
                onStartChange={(startTimeText) => updateVideo(0, { startTimeText })}
                onEndChange={(endTimeText) => updateVideo(0, { endTimeText })}
                onDuration={(duration) => updateVideo(0, { duration })}
              />
              {renderVideoTitle(videos[0])}
            </div>
            <div className={styles.fields}>
              {categoriesField}
              {renderFields(videos[0], 0)}
            </div>
          </section>
        )}

        {videos.length > 0 && isPlaylist && (
          <>
            {categoriesField}
            <section className={styles.videosList}>
              <div className={styles.batchBar}>
                <span className={styles.batchCounts} role="status">
                  {isProposing
                    ? 'Recherche des réponses…'
                    : proposalCounts.sure + proposalCounts.confirm > 0
                      ? `${proposalCounts.sure} sûre${proposalCounts.sure > 1 ? 's' : ''} · ${proposalCounts.confirm} à confirmer`
                      : ''}
                </span>
                <button
                  type="button"
                  className={`${ds.btn} ${ds.btnSecondary}`}
                  onClick={() => void proposeAll()}
                  disabled={isProposing || selectedCategories.length === 0}
                  title={
                    selectedCategories.length === 0 ? 'Choisis d’abord la catégorie' : undefined
                  }
                >
                  {isProposing ? (
                    <Loader2 size={16} className={styles.spinner} aria-hidden="true" />
                  ) : null}
                  Proposer les réponses
                </button>
              </div>
              <div className={styles.videosListHeader}>
                <h2 className={styles.sectionTitle}>
                  {`${selectedVideosCount}/${videos.length} vidéos sélectionnées`}
                  {videosWithoutAnswer > 0 && (
                    <span className={styles.sectionWarning}>
                      {` · ${videosWithoutAnswer} sans réponse`}
                    </span>
                  )}
                </h2>
                <div className={styles.selectAllButtons}>
                  {!allSelected && (
                    <button
                      type="button"
                      className={`${ds.btn} ${ds.btnTertiary}`}
                      onClick={handleSelectAll}
                    >
                      Tout sélectionner
                    </button>
                  )}
                  {!noneSelected && (
                    <button
                      type="button"
                      className={`${ds.btn} ${ds.btnTertiary}`}
                      onClick={handleDeselectAll}
                    >
                      Tout désélectionner
                    </button>
                  )}
                </div>
              </div>
              <ul className={styles.videosGrid}>
                {videos.map((video, index) => (
                  <li
                    key={video.videoId}
                    className={`${styles.videoItem} ${!video.selected ? styles.unselected : ''}`}
                  >
                    <div className={styles.videoItemHeader}>
                      <label className={styles.videoCheckbox}>
                        <input
                          type="checkbox"
                          checked={video.selected}
                          onChange={() => handleToggleVideo(index)}
                          aria-label={`Importer « ${video.title} »`}
                        />
                        Importer
                      </label>
                      <button
                        type="button"
                        className={`${ds.btn} ${ds.btnTertiary} ${styles.removeVideoButton}`}
                        onClick={() => handleRemoveVideo(index)}
                        aria-label={`Retirer « ${video.title} »`}
                        title="Retirer cette vidéo"
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                    {renderVideoSummary(video)}
                    {!video.answer.trim() && video.selected && (
                      <p className={styles.videoWarning}>
                        <TriangleAlert size={16} aria-hidden="true" /> Sans réponse, elle ne sera
                        pas importée.
                      </p>
                    )}
                    {video.selected && renderFields(video, index)}
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}

        {videos.length > 0 && (
          <div className={styles.videoImportFooter}>
            {isImporting && (
              <p className={styles.importProgress} role="status">
                <Loader2 size={18} className={styles.spinner} aria-hidden="true" />
                Importation… {importProgress.current}/{importProgress.total}
              </p>
            )}
            <button
              type="button"
              className={`${ds.btn} ${ds.btnSecondary}`}
              onClick={handleCancel}
              disabled={isImporting}
            >
              Annuler
            </button>
            <button
              type="button"
              className={`${ds.btn} ${ds.btnPrimary}`}
              onClick={handleImport}
              disabled={
                isImporting || selectedCategories.length === 0 || selectedVideos.length === 0
              }
            >
              {isEditing
                ? 'Enregistrer'
                : isPlaylist
                  ? `Importer ${selectedVideos.length} vidéo${selectedVideos.length > 1 ? 's' : ''}`
                  : 'Importer la vidéo'}
            </button>
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={confirmState.type !== null}
        title={CONFIRM_COPY[confirmState.type ?? 'import'].title}
        message={confirmState.message}
        confirmText={CONFIRM_COPY[confirmState.type ?? 'import'].action}
        cancelText="Garder"
        variant={confirmState.type === 'import' ? 'info' : 'danger'}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState({ type: null, message: '', onConfirm: () => {} })}
      />
    </div>
  )
}
