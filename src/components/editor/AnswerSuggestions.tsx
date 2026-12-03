import ds from '@/styles/shared/DesignSystem.module.scss'
import styles from '@/components/editor/AnswerSuggestions.module.scss'
import { useEffect, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { ApiError } from '@/api'
import { suggestionService, type SuggestResponse } from '@/services/suggestionService'

interface AnswerSuggestionsProps {
  /** Le titre de la vidéo (YouTube) : la base de la recherche */
  title: string
  /** Les catégories de la question : elles choisissent le référentiel */
  categories: string[]
  /** La personne choisit une proposition : réponse, indice et champs (artiste, année…) à reporter dans le formulaire */
  onPick: (answer: string, hint?: string, fields?: Record<string, string>) => void
  /** Espacement propre au formulaire hôte */
  className?: string
  /**
   * Cherche tout seul dès qu'il y a un titre et une catégorie, et reporte la
   * première proposition tant que la réponse du formulaire est vide (`answerEmpty`).
   */
  auto?: boolean
  /** La réponse du formulaire est vide : la première proposition peut la remplir */
  answerEmpty?: boolean
}

const SOURCE_LABELS: Record<string, string> = {
  IA: 'IA',
  AniList: 'AniList',
  Wikidata: 'Wikidata',
  Deezer: 'Deezer',
}

/**
 * « Suggérer » : propose une réponse et un indice à partir du titre de la vidéo,
 * d'après les référentiels publics (AniList, Wikidata, Deezer) et, si le serveur
 * l'a réglée, l'IA. Un clic sur une proposition la reporte dans le formulaire,
 * qui reste modifiable. Avec `auto`, la recherche part seule et la première
 * proposition remplit une réponse vide (jamais une réponse déjà saisie).
 */
export default function AnswerSuggestions({
  title,
  categories,
  onPick,
  className,
  auto = false,
  answerEmpty = false,
}: AnswerSuggestionsProps) {
  const [state, setState] = useState<
    | { status: 'idle' }
    | { status: 'loading' }
    | { status: 'done'; result: SuggestResponse }
    | { status: 'error'; message: string }
  >({ status: 'idle' })
  const [picked, setPicked] = useState<number | null>(null)

  // Autre vidéo ou autres catégories : les propositions affichées ne valent plus
  const categoriesKey = categories.join('|')
  useEffect(() => {
    setState({ status: 'idle' })
    setPicked(null)
  }, [title, categoriesKey])

  const canSuggest = title.trim().length > 0 && state.status !== 'loading'
  // Lu à l'arrivée des propositions : la personne a pu taper pendant la recherche
  const answerEmptyRef = useRef(answerEmpty)
  answerEmptyRef.current = answerEmpty

  // Recherche automatique : une fois par vidéo et par jeu de catégories (l'effet
  // ci-dessus remet l'état à « idle » quand l'un ou l'autre change)
  const autoReady = auto && state.status === 'idle' && title.trim() !== '' && categories.length > 0
  useEffect(() => {
    if (autoReady) void runSuggest(true)
  }, [autoReady])

  const count = state.status === 'done' ? state.result.suggestions.length : 0
  const statusText =
    state.status === 'error'
      ? state.message
      : state.status === 'done'
        ? count === 0
          ? 'Aucune proposition : essaie de corriger le titre de la vidéo ou la catégorie.'
          : `${count} proposition${count > 1 ? 's' : ''} : clique pour la reprendre.`
        : ''
  // Les erreurs et l'absence de résultat se lisent ; le compte n'est que pour les lecteurs d'écran
  const statusVisible = state.status === 'error' || (state.status === 'done' && count === 0)

  const runSuggest = async (fromAuto = false) => {
    setState({ status: 'loading' })
    setPicked(null)
    try {
      const result = await suggestionService.suggest(title, categories)
      setState({ status: 'done', result })
      // La première proposition ne remplace jamais une réponse déjà saisie
      const first = result.suggestions[0]
      if (fromAuto && first && answerEmptyRef.current) {
        setPicked(0)
        onPick(first.answer, first.hint, first.fields)
      }
    } catch (error) {
      const message =
        error instanceof ApiError && error.status === 401
          ? error.message
          : 'Les suggestions ne répondent pas pour l’instant.'
      setState({ status: 'error', message })
    }
  }

  const handleSuggest = () => {
    if (canSuggest) void runSuggest()
  }

  return (
    <div className={`${styles.panel} ${className ?? ''}`}>
      <div className={styles.header}>
        <button
          type="button"
          className={`${ds.btn} ${ds.btnSecondary} ${styles.suggestButton}`}
          onClick={handleSuggest}
          disabled={!canSuggest}
          aria-busy={state.status === 'loading'}
          title={canSuggest || state.status === 'loading' ? undefined : 'Il faut d’abord une vidéo'}
        >
          <Sparkles size={16} aria-hidden="true" />
          {state.status === 'loading' ? 'Recherche…' : 'Suggérer la réponse'}
        </button>
        {state.status === 'done' && (
          <span className={styles.query}>
            pour « {state.result.query} »
            {state.result.ai === 'failed' && ' · IA indisponible, référentiels seuls'}
          </span>
        )}
      </div>

      {/* Annonce courte pour les lecteurs d'écran ; la liste reste hors de la zone annoncée */}
      <p role="status" className={statusVisible ? styles.message : 'iozy-sr-only'}>
        {statusText}
      </p>

      {state.status === 'done' && state.result.suggestions.length > 0 && (
        <ul className={styles.list} aria-label="Propositions de réponse">
          {state.result.suggestions.map((suggestion, index) => (
            <li key={`${suggestion.source}-${suggestion.answer}`}>
              <button
                type="button"
                className={`${styles.item} ${picked === index ? styles.itemPicked : ''}`}
                aria-pressed={picked === index}
                onClick={() => {
                  setPicked(index)
                  onPick(suggestion.answer, suggestion.hint, suggestion.fields)
                }}
              >
                <span className={styles.itemText}>
                  <span className={styles.itemAnswer}>{suggestion.answer}</span>
                  {suggestion.hint && <span className={styles.itemHint}>{suggestion.hint}</span>}
                </span>
                <span
                  className={`${styles.source} ${suggestion.source === 'IA' ? styles.sourceAi : ''}`}
                >
                  {SOURCE_LABELS[suggestion.source] ?? suggestion.source}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
