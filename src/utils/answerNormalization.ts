/** La validation est au serveur (`answerUtils.js`) ; ici, de quoi chercher et suggérer */

/**
 * Normalise une chaîne de caractères pour la comparaison :
 * - Supprime les accents
 * - Convertit en minuscules
 * - Supprime les espaces en début/fin
 * - Remplace les espaces multiples par un seul espace
 * - Supprime les caractères spéciaux non nécessaires
 */
export function normalizeAnswer(answer: string): string {
  if (!answer) return ''

  return (
    answer
      .trim()
      // Normaliser les espaces multiples (y compris les espaces insécables)
      .replace(/\s+/g, ' ')
      // Supprimer les accents
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      // Convertir en minuscules
      .toLowerCase()
      // Supprimer seulement certains caractères de ponctuation (garder tirets, apostrophes)
      // Supprimer : ! ? . , ; : ( ) [ ] { } " « » “ ” mais garder - et '
      .replace(/[!?.,;:()[\]{}"«»\u201C\u201D]/g, '')
      // Apostrophes typographiques (’ ‘ ` ´) → apostrophe droite : « L’Attaque » = « L'Attaque »
      .replace(/[\u2018\u2019`\u00B4]/g, "'")
      // Normaliser les tirets (différents types de tirets)
      .replace(/[–—]/g, '-')
      .trim()
  )
}
