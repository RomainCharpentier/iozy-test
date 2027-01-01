/**
 * Configuration globale pour les tests
 */
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
import { forgetKept } from '@/hooks/useKept'

// Cleanup après chaque test : rien ne passe au suivant (données gardées, dernier compte vu)
afterEach(() => {
  cleanup()
  forgetKept()
  localStorage.removeItem('iozytest-account')
})

// Mock pour window.matchMedia (utilisé par certains composants)
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
})
