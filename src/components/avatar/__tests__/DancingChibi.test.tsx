import { act, render } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import DancingChibi, { DANCE_MS } from '@/components/avatar/DancingChibi'

const seen = vi.hoisted(() => ({ props: {} as { pose?: string; motion?: string | null } }))
vi.mock('@/components/avatar/ChibiView', () => ({
  default: (props: typeof seen.props) => {
    seen.props = props
    return null
  },
}))

test('immobile à l’arrivée, il danse à chaque appui puis s’arrête', () => {
  vi.useFakeTimers()
  const look = { avatar: 'miso' }
  const { rerender } = render(<DancingChibi look={look} dances={4} />)
  expect(seen.props).toMatchObject({ pose: 'neutral', motion: null })
  rerender(<DancingChibi look={look} dances={5} />)
  expect(seen.props).toMatchObject({ pose: 'happy', motion: 'spin' })
  act(() => vi.advanceTimersByTime(DANCE_MS))
  expect(seen.props).toMatchObject({ pose: 'neutral', motion: null })
  vi.useRealTimers()
})
