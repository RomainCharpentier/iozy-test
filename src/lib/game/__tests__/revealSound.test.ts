import { expect, it } from 'vitest'
import { revealSound } from '@/lib/game/revealSound'

const sound = (over: Partial<Parameters<typeof revealSound>[0]>) =>
  revealSound({ verdict: true, me: { streak: 1 }, round: 4, judgedLive: false, ...over })

it('la révélation dit ce que l’extrait a donné au joueur', () => {
  expect(sound({})).toBe('right')
  expect(sound({ verdict: false })).toBe('wrong')
  expect(sound({ me: { streak: 3 } })).toBe('streak')
  // L'animateur ne joue pas ; à la rapidité, la bonne réponse a déjà sonné
  expect(sound({ verdict: undefined, me: undefined })).toBe('reveal')
  expect(sound({ judgedLive: true })).toBe('reveal')
})

it('en survie, la vie perdue ou la chute sonne une fois, sur son extrait', () => {
  expect(sound({ verdict: false, me: { lives: 2, lostAt: 4 } })).toBe('life')
  expect(sound({ verdict: false, me: { lives: 0, lostAt: 4, outAt: 4 } })).toBe('out')
  expect(sound({ verdict: false, me: { lives: 0, lostAt: 3, outAt: 3 } })).toBe('reveal')
})
