import { describe, expect, it } from 'vitest'
import { loudnessOfBlocks } from '@/lib/media/measureLoudness'

/** L'énergie d'un bloc à ce niveau (LUFS) */
const at = (lufs: number) => 10 ** ((lufs + 0.691) / 10)

describe('loudnessOfBlocks', () => {
  it('donne le niveau par rapport à la référence de YouTube (-14 LUFS)', () => {
    expect(loudnessOfBlocks([at(-14), at(-14)])).toBe(0)
    expect(loudnessOfBlocks([at(-20), at(-20)])).toBe(-6)
  })

  it('ne compte ni les silences ni les passages très faibles', () => {
    expect(loudnessOfBlocks([0, at(-80), at(-20), at(-20), at(-45)])).toBe(-6)
  })

  it('rend null pour un extrait muet', () => {
    expect(loudnessOfBlocks([0, 0])).toBeNull()
    expect(loudnessOfBlocks([])).toBeNull()
  })
})
