import ds from '@/styles/shared/DesignSystem.module.scss'
import editor from '@/components/editor/Editor.module.scss'
import styles from '@/components/editor/AnswerSuggestions.module.scss'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Loader2, Search, WandSparkles } from 'lucide-react'
import { ApiError } from '@/api'
import {
  suggestionService,
  type AnswerSuggestion,
  type SuggestResponse,
} from '@/services/suggestionService'
import { useHasAi } from '@/components/editor/useHasAi'

interface AnswerSuggestionsProps {
  /** Le titre de la vidéo (YouTube) : la base de la recherche */
  title: string
  /** Les catégories de la question : elles choisissent le référentiel */
  categories: string[]
  /** La réponse déjà saisie, que l'IA garde */
  answer: string
  /** La première proposition arrive : elle remplit les champs vides du formulaire */
  onFill: (suggestion: AnswerSuggestion) => void
  /** La personne choisit une proposition : elle remplace la réponse et l'indice */
  onPick: (suggestion: AnswerSuggestion) => void
  /** Cherche tout seul dès qu'il y a un titre, et un thème si le serveur n'a pas l'IA */
  auto?: boolean
  /** Le bouton reste enfoncé : les fiches suivantes se remplissent aussi toutes seules */
  onAuto?: (auto: boolean) => void
  /** À côté du bouton */
  children?: ReactNode
}

/**
 * « Remplir avec l'IA », ou « Suggérer la réponse » d'après les seuls référentiels publics
 * (AniList, Wikidata, Deezer) quand le serveur n'a pas l'IA. La première proposition remplit les
 * champs vides ; les autres se choisissent d'un clic. Rien n'est enregistré.
 */
export default function AnswerSuggestions({
  title,
  categories,
  answer,
  onFill,
  onPick,
  auto = false,
  onAuto,
  children,
}: AnswerSuggestionsProps) {
  const hasAi = useHasAi()
  const [state, setState] = useState<
    | { status: 'idle' }
    | { status: 'loading' }
    | { status: 'done'; result: SuggestResponse }
    | { status: 'error'; message: string }
  >({ status: 'idle' })
  const [picked, setPicked] = useState<number | null>(null)

  // Autre vidéo, autres catégories ou fiche fermée : la recherche en route ne vaut plus.
  // Sauf celle de l'IA, qui se paie : un thème coché après coup ne la fait pas recommencer
  const requestRef = useRef(0)
  const titleRef = useRef(title)
  const categoriesKey = categories.join('|')
  useEffect(() => {
    const paid =
      state.status === 'done'
        ? state.result.ai === 'used' && state.result.suggestions.length > 0
        : state.status === 'loading' && hasAi
    if (paid && titleRef.current === title) return
    titleRef.current = title
    requestRef.current += 1
    setState({ status: 'idle' })
    setPicked(null)
  }, [title, categoriesKey])
  useEffect(
    () => () => {
      requestRef.current += 1
    },
    []
  )

  const canSuggest = title.trim().length > 0 && state.status !== 'loading'

  const runSuggest = async () => {
    const request = ++requestRef.current
    setState({ status: 'loading' })
    setPicked(null)
    try {
      const result = await suggestionService.suggest(title, categories, answer)
      if (request !== requestRef.current) return
      setState({ status: 'done', result })
      if (result.suggestions[0]) onFill(result.suggestions[0])
    } catch (error) {
      if (request !== requestRef.current) return
      const message =
        error instanceof ApiError && error.status === 401
          ? error.message
          : 'Les suggestions ne répondent pas pour l’instant.'
      setState({ status: 'error', message })
    }
  }

  const autoReady =
    auto && state.status === 'idle' && title.trim() !== '' && (hasAi || categories.length > 0)
  useEffect(() => {
    if (autoReady) void runSuggest()
  }, [autoReady])

  const suggestions = state.status === 'done' ? state.result.suggestions : []
  const statusText =
    state.status === 'error'
      ? state.message
      : state.status !== 'done'
        ? ''
        : suggestions.length === 0
          ? 'Aucune proposition pour cette vidéo.'
          : state.result.ai === 'failed'
            ? 'IA indisponible, référentiels seuls.'
            : `${suggestions.length} proposition${suggestions.length > 1 ? 's' : ''}`
  // Le compte n'est que pour les lecteurs d'écran
  const statusVisible =
    state.status === 'error' ||
    (state.status === 'done' && (suggestions.length === 0 || state.result.ai === 'failed'))
  const label = hasAi ? 'Remplir avec l’IA' : 'Suggérer la réponse'
  const Icon = state.status === 'loading' ? Loader2 : hasAi ? WandSparkles : Search

  return (
    <div className={styles.panel}>
      <div className={styles.row}>
        <button
          type="button"
          className={`${ds.btn} ${ds.btnSecondary} ${hasAi ? editor.white : ''}`}
          onClick={() => {
            onAuto?.(!auto)
            if (canSuggest && !(onAuto && auto)) void runSuggest()
          }}
          disabled={!canSuggest}
          aria-pressed={onAuto ? auto : undefined}
          // Dans la fiche, la place manque : un mot, le reste au survol
          aria-label={onAuto ? label : undefined}
          title={onAuto ? label : undefined}
          aria-busy={state.status === 'loading'}
        >
          <Icon
            size={18}
            aria-hidden="true"
            className={state.status === 'loading' ? editor.spinner : undefined}
          />
          {state.status === 'loading' ? 'Recherche…' : onAuto ? label.split(' ')[0] : label}
        </button>
        {children}
      </div>

      {/* Annonce courte pour les lecteurs d'écran ; la liste reste hors de la zone annoncée */}
      <p role="status" className={statusVisible ? styles.message : 'iozy-sr-only'}>
        {statusText}
      </p>

      {suggestions.length > 0 && (
        <ul className={styles.list} aria-label="Propositions de réponse">
          {suggestions.map((suggestion, index) => (
            <li key={`${suggestion.source}-${suggestion.answer}`}>
              <button
                type="button"
                className={editor.chip}
                aria-pressed={picked === index}
                title={suggestion.hint}
                onClick={() => {
                  setPicked(index)
                  onPick(suggestion)
                }}
              >
                {suggestion.answer} <small>{suggestion.source}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
