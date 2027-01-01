import { vi } from 'vitest'
import { renderHook } from '@testing-library/react'

const play = vi.hoisted(() => vi.fn())
vi.mock('@/utils/sounds', () => ({
  soundManager: { play, setEnabled: vi.fn(), setVolume: vi.fn() },
}))

import { useChatSound } from '@/hooks/useRoomSounds'
import { settingsService } from '@/services/settingsService'
import type { ChatMessage } from '@/lib/game/chatLog'

it('un message s’entend, sauf « Son des messages » coupé', () => {
  const message = (seq: number) => [{ seq, playerId: 'autre' } as ChatMessage]
  const { rerender } = renderHook(({ list }) => useChatSound(list), {
    initialProps: { list: message(1) },
  })
  rerender({ list: message(2) })
  expect(play).toHaveBeenCalledTimes(1)

  settingsService.updateSetting('chatSound', false)
  rerender({ list: message(3) })
  expect(play).toHaveBeenCalledTimes(1)
  settingsService.updateSetting('chatSound', true)
})
