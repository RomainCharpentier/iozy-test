import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import ExtractRangePicker from '@/components/editor/ExtractRangePicker'
import ReplayPlayer from '@/pages/GamePage/ui/end/ReplayPlayer'
import { SoundVideo, useSoundPlayer } from '@/pages/LibraryPage/player'
import { rowOfSound } from '@/lib/bank/rows'
import type { RecapRound } from '@/lib/game/recap'

vi.mock('@/utils/sounds', () => ({
  soundManager: { play: vi.fn(), playIfQuiet: vi.fn(), setEnabled: vi.fn(), setVolume: vi.fn() },
}))

const VIDEO = 'dQw4w9WgXcQ'
let created: { unloadModule: ReturnType<typeof vi.fn>; events: Required<YT.Events> }[] = []

beforeEach(() => {
  created = []
  window.YT = {
    Player: class {
      unloadModule = vi.fn()
      setVolume = vi.fn()
      events: Required<YT.Events>
      constructor(_: unknown, options: YT.PlayerOptions) {
        this.events = options.events as Required<YT.Events>
        created.push(this)
      }
    },
  } as unknown as typeof window.YT
})
afterEach(() => {
  delete (window as Partial<Window>).YT
})

/** YouTube les remet de lui-même : au chargement du module et à chaque reprise */
function expectNoCaptions() {
  const [player] = created
  const event = { target: player, data: 1 } as unknown as YT.OnStateChangeEvent
  player.events.onApiChange(event as unknown as YT.OnApiChangeEvent)
  player.events.onStateChange(event)
  expect(player.unloadModule.mock.calls).toEqual([['captions'], ['captions']])
}

describe('sous-titres YouTube coupés hors de la partie', () => {
  it('dans la Bibliothèque', () => {
    const row = rowOfSound({ video: VIDEO, start: 0, title: 'X', categories: [] })
    const Listening = () => {
      const player = useSoundPlayer(false)
      if (player.now) return <SoundVideo player={player} sheet={false} />
      return <button onClick={() => player.play([row])}>Écouter</button>
    }
    render(<Listening />)
    fireEvent.click(screen.getByRole('button'))
    expectNoCaptions()
  })

  it("dans le choix de l'extrait", () => {
    const range = { startText: '', endText: '' }
    render(
      <ExtractRangePicker
        videoId={VIDEO}
        title=""
        range={range}
        onKeep={vi.fn()}
        onCancel={vi.fn()}
      />
    )
    expectNoCaptions()
  })

  it('en réécoute à la fin de la partie', () => {
    const round = { index: 0, answer: 'X', mediaUrl: `https://youtu.be/${VIDEO}` } as RecapRound
    render(<ReplayPlayer round={round} start={3} onClose={vi.fn()} />)
    expect(screen.getByTestId<HTMLIFrameElement>('replay-frame').src).toContain('enablejsapi=1')
    expectNoCaptions()
  })
})
