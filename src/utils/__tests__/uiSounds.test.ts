import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { soundManager } from '@/utils/sounds'
import { installUiSounds, playUiSoundFor } from '@/utils/uiSounds'

const notes: number[] = []
let now = 0

const param = (onSet?: (value: number) => void) => ({
  setValueAtTime: (value: number) => onSet?.(value),
  linearRampToValueAtTime: vi.fn(),
  exponentialRampToValueAtTime: vi.fn(),
})
const node = { connect: vi.fn(), start: vi.fn(), stop: vi.fn() }

class FakeAudioContext {
  currentTime = 0
  sampleRate = 10
  destination = {}
  createOscillator = () => ({ ...node, frequency: param((f) => notes.push(f)) })
  createGain = () => ({ ...node, gain: param() })
  createBuffer = () => ({ getChannelData: () => new Float32Array(15) })
  createBufferSource = () => ({ ...node })
  createBiquadFilter = () => ({ ...node, frequency: param() })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('AudioContext', FakeAudioContext)
  now += 10_000
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  notes.length = 0
  soundManager.setEnabled(true)
  installUiSounds()
})

afterEach(() => {
  document.removeEventListener('click', playUiSoundFor, true)
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

/** Clique le premier élément `[data-t]` (ou le premier tout court) et rend le son joué */
function click(html: string) {
  document.body.innerHTML = html
  const el = (document.querySelector('[data-t]') ?? document.body.firstElementChild) as HTMLElement
  const play = vi.spyOn(soundManager, 'play')
  el.click()
  now += 1000
  vi.runAllTimers()
  const played = play.mock.calls.map(([name]) => name)
  play.mockRestore()
  return played
}

it('chaque geste a son son, lu dans l’élément', () => {
  expect(click('<button><i data-t>Jouer</i></button>')).toEqual(['tap'])
  expect(click('<a href="#profil">Profil</a>')).toEqual(['nav'])
  expect(click('<input type="checkbox" />')).toEqual(['on'])
  expect(click('<input type="checkbox" checked />')).toEqual(['off'])
  expect(click('<button aria-pressed="mixed">Rock</button>')).toEqual(['on'])
  expect(click('<button role="radio" aria-checked="false">Rose</button>')).toEqual(['pick'])
  expect(click('<button aria-expanded="true">Plus</button>')).toEqual(['open'])
  expect(click('<details open><summary data-t>Taux</summary></details>')).toEqual(['close'])
  expect(click('<button aria-label="Fermer le chat">x</button>')).toEqual(['close'])
  expect(click('<button type="submit">OK</button>')).toEqual(['confirm'])
  expect(click('<a href="#x" data-sound="back">Jouer</a>')).toEqual(['back'])
})

it('l’état se lit après le clic : le bouton qui vient de s’éteindre le dit', () => {
  document.body.innerHTML = '<button aria-pressed="true">Rock</button>'
  const button = document.querySelector('button')!
  button.addEventListener('click', () => button.setAttribute('aria-pressed', 'false'))
  const play = vi.spyOn(soundManager, 'play')
  button.click()
  vi.runAllTimers()
  expect(play).toHaveBeenCalledWith('off')
})

it('rien quand les effets sont coupés, hors d’un bouton, ou pendant un extrait', () => {
  expect(click('<p>texte</p>')).toEqual([])
  expect(click('<button aria-disabled="true">Non</button>')).toEqual([])
  expect(click('<div data-ui-silent><button data-t>Passer</button></div>')).toEqual([])
  soundManager.setEnabled(false)
  click('<button>Jouer</button>')
  expect(notes).toHaveLength(0)
})

it('un clic qui a déjà son propre son n’en joue pas un deuxième', () => {
  document.body.innerHTML = '<button>Lancer</button>'
  const button = document.querySelector('button')!
  button.addEventListener('click', () => soundManager.play('go'))
  button.click()
  vi.runAllTimers()
  expect(notes).toHaveLength(2)
})
