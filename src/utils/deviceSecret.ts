/**
 * Le secret de l'appareil (N-02, Q-09) : il retrouve les soirées jouées ici et
 * permet d'« Effacer mon nom ». Contrairement au `playerId`, que les autres
 * joueurs voient passer, il ne quitte l'appareil que vers le serveur, qui n'en
 * garde qu'une empreinte.
 */
const DEVICE_SECRET_KEY = 'iozytest-device-secret'

/** Stockage refusé (navigation privée stricte) : un secret pour cette visite */
let visitSecret: string | null = null

function randomSecret(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, '')
  }
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function getDeviceSecret(): string {
  try {
    const saved = localStorage.getItem(DEVICE_SECRET_KEY)
    if (saved && /^[A-Za-z0-9_-]{16,128}$/.test(saved)) return saved
    const secret = randomSecret()
    localStorage.setItem(DEVICE_SECRET_KEY, secret)
    return secret
  } catch {
    return (visitSecret ??= randomSecret())
  }
}
