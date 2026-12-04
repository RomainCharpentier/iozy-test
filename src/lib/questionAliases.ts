/**
 * Autres réponses acceptées d'un extrait (A-02), côté éditeur. Même bornes que
 * `server/domain/questionAliases.js` (10 au plus, 100 caractères).
 */

/** Autres réponses acceptées (A-02) : une par ligne, sans doublon, 10 au plus */
export const ALIASES_MAX = 10
export const ALIAS_MAX_LENGTH = 100
export function parseAliases(text: string, answer = ''): string[] {
  const seen = new Set([answer.trim().toLowerCase()])
  const aliases: string[] = []
  for (const line of text.split('\n')) {
    const alias = line.trim().slice(0, ALIAS_MAX_LENGTH)
    if (!alias || seen.has(alias.toLowerCase())) continue
    seen.add(alias.toLowerCase())
    aliases.push(alias)
    if (aliases.length >= ALIASES_MAX) break
  }
  return aliases
}
