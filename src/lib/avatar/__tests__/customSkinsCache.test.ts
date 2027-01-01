import { expect, it, vi } from 'vitest'
import { forgetCustomSkins, loadCustomSkins } from '@/lib/avatar/customSkins'

it('la liste gardée suffit, sauf juste après un passage à l’atelier', async () => {
  const fetched = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => new Response('{"skins":[]}'))
  await loadCustomSkins()
  forgetCustomSkins()
  await loadCustomSkins()
  expect(fetched.mock.calls.map(([, init]) => init?.cache)).toEqual(['default', 'reload'])
  fetched.mockRestore()
})
