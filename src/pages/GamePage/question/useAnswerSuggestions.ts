import { useEffect, useMemo, useState } from 'react'
import type { Category, Question } from '@/types'
import { loadSuggestions } from '@/services/bankService'

/**
 * Construit une liste de suggestions dédoublonnée et triée (l'ordre ne trahit aucune question).
 */
export function buildSuggestionPool(answers: unknown[]): string[] {
  const unique = new Set<string>()
  for (const answer of answers) {
    if (typeof answer === 'string' && answer.trim()) unique.add(answer.trim())
  }
  return Array.from(unique).sort((a, b) => a.localeCompare(b))
}

/**
 * Suggestions d’autocomplétion : réponses des thèmes de la partie et titres leurres du même genre (A-03),
 * triés, via la route publique `/api/bank/suggestions` (la banque
 * entière est réservée à l'éditeur, F-02). Les questions reçues du serveur de jeu
 * n'ont plus de champ `answer` avant le reveal, et la liste ne permet pas de savoir
 * quelle réponse correspond à la question en cours.
 */
export function useAnswerSuggestions(questions: Question[]): string[] {
  const categoriesKey = useMemo(() => {
    const categories = new Set<string>()
    for (const q of questions) {
      const cats = Array.isArray(q.category) ? q.category : [q.category]
      cats.forEach((c) => c && categories.add(c))
    }
    return Array.from(categories).sort().join('|')
  }, [questions])

  const [pool, setPool] = useState<string[]>([])

  useEffect(() => {
    if (!categoriesKey) {
      setPool([])
      return
    }
    let cancelled = false
    const categories = categoriesKey.split('|') as Category[]
    // Vide si l'API est indisponible : suggestions désactivées
    loadSuggestions(categories).then((answers) => {
      if (!cancelled) setPool(buildSuggestionPool(answers))
    })
    return () => {
      cancelled = true
    }
  }, [categoriesKey])

  return pool
}
