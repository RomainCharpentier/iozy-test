import { countAvailable } from '@/services/bankService'

describe('countAvailable', () => {
  it('serveur muet : null (on ne sait pas), jamais 0 (aucun extrait)', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('hors ligne'))
    expect(await countAvailable(['films'])).toBeNull()
  })
})
