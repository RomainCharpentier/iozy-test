/**
 * A-13 : l'onglet retient son salon, une seule fois et pas indéfiniment.
 */
import { clearResume, loadResume, saveResume, RESUME_MAX_AGE_MS } from '@/lib/game/resume'

beforeEach(() => sessionStorage.clear())

describe('reprise après rechargement', () => {
  it('retient le salon et le nom', () => {
    saveResume('ABC123', 'Inès')
    expect(loadResume()).toMatchObject({ roomCode: 'ABC123', playerName: 'Inès' })
  })

  it('oublie le salon après un départ volontaire', () => {
    saveResume('ABC123', 'Inès')
    clearResume()
    expect(loadResume()).toBeNull()
  })

  it('ignore un salon trop ancien, et l’efface', () => {
    saveResume('ABC123', 'Inès')
    expect(loadResume(Date.now() + RESUME_MAX_AGE_MS + 1)).toBeNull()
    expect(loadResume()).toBeNull()
  })

  it('ignore une valeur illisible', () => {
    sessionStorage.setItem('iozytest-partie-en-cours', '{cassé')
    expect(loadResume()).toBeNull()
  })
})
