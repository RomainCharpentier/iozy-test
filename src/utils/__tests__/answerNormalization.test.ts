/** Recherche et suggestions : insensibles aux accents, majuscules, ponctuation et apostrophes */
import { hasAllWords, normalizeAnswer } from '@/utils/answerNormalization'

it.each([
  ['POKEMON', 'Pokémon'],
  ['pirates des caraibes', 'Pirates des Caraïbes'],
  ['L’Attaque', "l'attaque"],
  ['super mario bros', 'Super Mario Bros.'],
])('« %s » = « %s »', (typed, title) => {
  expect(normalizeAnswer(typed)).toBe(normalizeAnswer(title))
})

it('un duo se trouve par ses deux artistes, dans n’importe quel ordre', () => {
  const duo = 'Lady Gaga × Bruno Mars'
  for (const typed of ['bruno mars, lady gaga', 'gaga & bruno', 'lady gaga feat bruno mars'])
    expect(hasAllWords(duo, typed)).toBe(true)
  expect(hasAllWords(duo, 'lady gaga, adele')).toBe(false)
  expect(hasAllWords(duo, 'gaga')).toBe(false)
})
