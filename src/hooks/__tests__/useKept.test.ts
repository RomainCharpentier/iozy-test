import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { forgetKept, useKept } from '@/hooks/useKept'

it('on revient avec la dernière valeur, jusqu’au changement de compte', () => {
  const first = renderHook(() => useKept<string[] | undefined>('essai', undefined))
  expect(first.result.current[0]).toBeUndefined()
  act(() => first.result.current[1](['a']))
  first.unmount()

  const back = renderHook(() => useKept<string[] | undefined>('essai', undefined))
  expect(back.result.current[0]).toEqual(['a'])
  back.unmount()

  forgetKept()
  const other = renderHook(() => useKept<string[] | undefined>('essai', undefined))
  expect(other.result.current[0]).toBeUndefined()
})
