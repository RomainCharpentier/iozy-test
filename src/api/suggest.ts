import { apiRequest } from '@/api/client'

/** Une proposition de réponse : d'un référentiel (AniList, Wikidata, Deezer) ou de l'IA. */
export interface AnswerSuggestion {
  answer: string
  hint?: string
  /** Champs trouvés avec la réponse (artiste, année, numéro…) */
  fields?: Record<string, string>
  /** Autres réponses à accepter (IA) */
  aliases?: string[]
  /** Le thème (IA), quand la demande n'en donnait pas */
  category?: string
  /** Un style de la banque (IA) : « Rock » */
  style?: string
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
  /** L'IA est-elle réglée sur le serveur ? */
  status: () => apiRequest<{ ai: boolean }>('/api/suggest/status'),

  suggest: (body: { title: string; categories: string[]; answer?: string }) =>
    apiRequest<SuggestResponse>('/api/suggest', { method: 'POST', body: JSON.stringify(body) }),

  /** Toute une playlist d'un coup (A-10) : un résultat par vidéo, dans l'ordre */
  batch: (items: { title: string; categories: string[] }[]) =>
    apiRequest<{ results: { suggestions: AnswerSuggestion[] }[] }>('/api/suggest/batch', {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),
}
