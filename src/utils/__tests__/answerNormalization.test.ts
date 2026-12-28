/** Recherche et suggestions : insensibles aux accents, majuscules, ponctuation et apostrophes */
import { normalizeAnswer } from '@/utils/answerNormalization'

it.each([
  ['POKEMON', 'Pokémon'],
  ['pirates des caraibes', 'Pirates des Caraïbes'],
  ['L’Attaque', "l'attaque"],
  ['super mario bros', 'Super Mario Bros.'],
])('« %s » = « %s »', (typed, title) => {
  expect(normalizeAnswer(typed)).toBe(normalizeAnswer(title))
})
