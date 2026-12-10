import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ pseudo: null as string | null, canEdit: false }))
const canEditBank = vi.hoisted(() => vi.fn())

vi.mock('@/services/bankService', () => ({ canEditBank }))
vi.mock('@/lib/account/GameAccount', () => ({
  useAccount: () => (state.pseudo ? { pseudo: state.pseudo } : null),
}))

import { resetCanEditCache, useCanEdit } from '@/hooks/useCanEdit'

describe('useCanEdit', () => {
  beforeEach(() => {
    resetCanEditCache()
    state.pseudo = null
    canEditBank.mockReset()
    canEditBank.mockImplementation(() => Promise.resolve(state.canEdit))
  })

  it('redemande au serveur quand on se connecte (onglet Éditeur pour un admin)', async () => {
    state.canEdit = false
    const { result, rerender } = renderHook(() => useCanEdit())
    await waitFor(() => expect(result.current).toBe(false))

    state.pseudo = 'Romain'
    state.canEdit = true
    rerender()
    await waitFor(() => expect(result.current).toBe(true))
    expect(canEditBank).toHaveBeenCalledTimes(2)
  })

  it('une seule question pour plusieurs onglets du même compte', async () => {
    state.canEdit = true
    const a = renderHook(() => useCanEdit())
    const b = renderHook(() => useCanEdit())
    await waitFor(() => expect(a.result.current).toBe(true))
    await waitFor(() => expect(b.result.current).toBe(true))
    expect(canEditBank).toHaveBeenCalledTimes(1)
  })
})
