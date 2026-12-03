/**
 * Aide au nommage des réponses (éditeur) : propositions des référentiels publics
 * et, si le serveur l'a réglée, de l'IA. Rien n'est rempli d'office : l'éditeur
 * montre les propositions, la personne choisit.
 */
import { suggestApi, type AnswerSuggestion, type SuggestResponse } from '@/api'

export type { AnswerSuggestion, SuggestResponse }

export const suggestionService = {
  suggest(title: string, categories: string[]): Promise<SuggestResponse> {
    return suggestApi.suggest({ title: title.trim(), categories })
  },
}
