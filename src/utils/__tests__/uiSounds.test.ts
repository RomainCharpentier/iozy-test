import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { soundManager } from '@/utils/sounds'
import { playUiSoundFor } from '@/utils/uiSounds'

const notes: number[] = []
let now = 0

class FakeAudioContext {
  currentTime = 0
  destination = {}
  createOscillator = () => ({
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    frequency: { setValueAtTime: (f: number) => notes.push(f) },
  })
  createGain = () => ({
    connect: vi.fn(),
    gain: {
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    },
  })
}

beforeEach(() => {
  vi.stubGlobal('AudioContext', FakeAudioContext)
  now += 10_000
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  notes.length = 0
  soundManager.setEnabled(true)
  document.addEventListener('click', playUiSoundFor)
})

afterEach(() => {
  document.removeEventListener('click', playUiSoundFor)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

/** Clique le premier élément `[data-t]` (ou le premier tout court) et rend les notes jouées */
function click(html: string) {
  document.body.innerHTML = html
  const el = (document.querySelector('[data-t]') ?? document.body.firstElementChild) as HTMLElement
  el.click()
  return notes.length
}

it('un bouton, un lien et une case ont chacun leur son', () => {
  expect(click('<button><i data-t>Jouer</i></button>')).toBe(1)
  now += 1000
  expect(click('<a href="#profil">Profil</a>')).toBe(3)
  now += 1000
  click('<input type="checkbox" />')
  const [low, high] = notes.slice(-2)
  now += 1000
  click('<input type="checkbox" checked />')
  expect(high).toBeGreaterThan(low)
  expect(notes.at(-1)).toBeLessThan(notes.at(-2)!)
})

it('rien quand les effets sont coupés, hors d’un bouton, ou pendant un extrait', () => {
  expect(click('<p>texte</p>')).toBe(0)
  expect(click('<button aria-disabled="true">Non</button>')).toBe(0)
  expect(click('<div data-ui-silent><button data-t>Passer</button></div>')).toBe(0)
  soundManager.setEnabled(false)
  expect(click('<button>Jouer</button>')).toBe(0)
})

it('un clic qui a déjà son propre son n’en joue pas un deuxième', () => {
  document.body.innerHTML = '<button>Lancer</button>'
  const button = document.querySelector('button')!
  button.addEventListener('click', () => soundManager.playStart())
  button.click()
  expect(notes).toHaveLength(4)
})
