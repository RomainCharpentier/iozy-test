/**
 * Aide au nommage des réponses (éditeur) : propositions des référentiels publics
 * et, si le serveur l'a réglée, de l'IA. Rien n'est enregistré d'office : l'éditeur
 * remplit les champs vides, la personne relit et enregistre.
 */
import { suggestApi, type AnswerSuggestion, type SuggestResponse } from '@/api'

export type { AnswerSuggestion, SuggestResponse }

let aiStatus: Promise<boolean> | null = null

export const suggestionService = {
  /** `answer` : la réponse déjà retenue, que l'IA garde en complétant le reste */
  suggest(title: string, categories: string[], answer = ''): Promise<SuggestResponse> {
    return suggestApi.suggest({ title: title.trim(), categories, answer: answer.trim() })
  },

  /** Le serveur a-t-il l'IA ? Demandé une fois ; en panne, c'est non, et on redemandera. */
  hasAi(): Promise<boolean> {
    aiStatus ??= suggestApi.status().then(
      ({ ai }) => ai,
      () => {
        aiStatus = null
        return false
      }
    )
    return aiStatus
  },
}
