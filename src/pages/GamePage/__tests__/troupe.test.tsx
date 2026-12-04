/**
 * La scène des personnages : ce que chacun montre pendant la devinette (jamais la
 * réponse) et au reveal ; le dessin ne recopie jamais un texte reçu.
 */
import { render, screen } from '@testing-library/react'
import Troupe, { actorStateOf, characterOf, TROUPE_FULL_BODY_MAX } from '@/pages/GamePage/ui/Troupe'
import { characterFromSeed, drawCharacter } from '@/components/character/parts'
import type { Player } from '@/lib/game/types'

const round = (over = {}) => ({
  isRevealPhase: false,
  foundPlayerIds: [] as string[],
  answeredPlayers: new Set<string>(),
  playerAnswers: {} as Record<string, string>,
  validatedAnswers: {} as Record<string, boolean>,
  ...over,
})

const players: Player[] = [
  { id: 'lea', name: 'Léa', score: 0 },
  { id: 'paul', name: 'Paul', score: 0 },
  { id: 'hote', name: 'Hôte', score: 0, isAnimator: true },
]

describe('Troupe', () => {
  it('devinette : « Trouvé ! » sans la réponse ; classique : « Réponse envoyée »', () => {
    const r = round({
      foundPlayerIds: ['lea'],
      answeredPlayers: new Set(['paul']),
      playerAnswers: { lea: 'Le Roi Lion' },
    })
    expect(actorStateOf('lea', r)).toMatchObject({
      expression: 'joie',
      bubble: 'Trouvé !',
      tone: 'found',
    })
    // Le cri choisi pour son personnage remplace « Trouvé ! »
    expect(actorStateOf('lea', r, 'Yatta !')).toMatchObject({ bubble: 'Yatta !', tone: 'found' })
    expect(actorStateOf('paul', r)).toMatchObject({ bubble: 'Réponse envoyée', tone: 'wait' })
    render(<Troupe players={players} selfId="paul" questionIndex={0} {...r} />)
    expect(screen.getByTestId('troupe').textContent).not.toMatch(/Roi Lion/)
    // L'animateur ne monte pas sur scène ; soi-même, c'est « Toi »
    expect(screen.getAllByTestId('troupe-actor')).toHaveLength(2)
    expect(screen.getByText('Toi')).toBeTruthy()
  })

  it('reveal : juste en joie avec ses points, faux barré et triste, rien dit = surpris', () => {
    const r = round({
      isRevealPhase: true,
      playerAnswers: { lea: 'roi lion', paul: 'Bambi' },
      validatedAnswers: { lea: true, paul: false },
      roundPoints: { lea: 92 },
    })
    expect(actorStateOf('lea', r)).toMatchObject({
      expression: 'joie',
      pose: 'victoire',
      bubble: 'roi lion',
      tone: 'ok',
      points: 92,
    })
    expect(actorStateOf('paul', r)).toMatchObject({
      expression: 'triste',
      bubble: 'Bambi',
      tone: 'ko',
    })
    expect(actorStateOf('zoe', r)).toMatchObject({ expression: 'surpris', bubble: null })
    render(<Troupe players={players} questionIndex={0} {...r} />)
    expect(screen.getByText('+92')).toBeTruthy()
  })

  it('au-delà de 8 joueurs, les têtes seules', () => {
    const many = Array.from({ length: TROUPE_FULL_BODY_MAX + 1 }, (_, i) => ({
      id: `p${i}`,
      name: `J${i}`,
      score: 0,
    }))
    render(<Troupe players={many} questionIndex={0} {...round()} />)
    expect(screen.getByTestId('troupe').getAttribute('data-heads')).toBe('true')
  })
})

describe('Personnage', () => {
  it('un invité a un personnage stable, tiré de son id, en pièces libres', () => {
    expect(characterFromSeed('abc')).toEqual(characterFromSeed('abc'))
    expect(characterOf({ id: 'abc', name: 'A', score: 0 })).toEqual(characterFromSeed('abc'))
    const free = ['court', 'carre', 'long', 'couettes', 'odango', 'hime', 'afro']
    for (const seed of ['a', 'b', 'c', 'd', 'e'])
      expect(free).toContain(characterFromSeed(seed).hair)
  })

  it('un id inconnu retombe sur la pièce par défaut, rien n’est recopié', () => {
    const evil = '"><script>alert(1)</script>'
    const svg = drawCharacter(
      { skin: evil, hair: evil, hairColor: evil, cloth: '#ff0000', headwear: evil },
      { ids: `x${evil}` }
    )
    expect(svg).not.toContain('<script')
    expect(svg).not.toContain('alert(1)')
    expect(svg).not.toContain('#ff0000')
    expect(svg.startsWith('<svg')).toBe(true)
  })
})
