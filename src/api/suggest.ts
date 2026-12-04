import { apiRequest } from '@/api/client'

/** Une proposition de réponse : d'un référentiel (AniList, Wikidata, Deezer) ou de l'IA. */
export interface AnswerSuggestion {
  answer: string
  hint?: string
  /** Champs trouvés avec la réponse (artiste, studio, année…) */
  fields?: Record<string, string>
  source: string
}

export interface SuggestResponse {
  /** La recherche tirée du titre de la vidéo */
  query: string
  kind: string
  suggestions: AnswerSuggestion[]
  /** 'used' : l'IA a répondu ; 'off' : non réglée ; 'failed' : en panne */
  ai: 'used' | 'off' | 'failed'
}

export const suggestApi = {
  suggest: (body: { title: string; categories: string[]; ai?: boolean }) =>
    apiRequest<SuggestResponse>('/api/suggest', { method: 'POST', body: JSON.stringify(body) }),

  /** Toute une playlist d'un coup (A-10) : un résultat par vidéo, dans l'ordre */
  batch: (items: { title: string; categories: string[] }[]) =>
    apiRequest<{ results: { suggestions: AnswerSuggestion[] }[] }>('/api/suggest/batch', {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),
}
