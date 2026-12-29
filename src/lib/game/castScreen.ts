/**
 * Relier une télé sans rien taper : l'écran (`/ecran`), ouvert par le bouton télé de l'hôte,
 * lui renvoie son code à 4 chiffres ; l'hôte le donne au serveur (`screen:pair`), comme s'il
 * l'avait saisi. Deux chemins : une fenêtre ouverte ici (« Cet écran »), ou une télé trouvée
 * par le navigateur (Presentation API, Chrome et Edge en HTTPS).
 */
interface Connection extends EventTarget {
  send: (data: string) => void
  terminate: () => void
}
interface Availability extends EventTarget {
  value: boolean
}
export interface CastRequest {
  start: () => Promise<Connection>
  getAvailability: () => Promise<Availability>
}
type PresentationNavigator = Navigator & {
  presentation?: {
    receiver?: { connectionList: Promise<EventTarget & { connections: Connection[] }> } | null
  }
}

/** L'adresse de la télé, sous le préfixe de l'app comme le lien d'invitation */
export const screenUrl = () => `${window.location.origin}${import.meta.env.BASE_URL}ecran`

/** Le code reçu d'un écran, ou null : rien d'autre que 4 chiffres ne passe */
export const readScreenCode = (data: unknown): string | null =>
  typeof data === 'string' && /^\d{4}$/.test(data) ? data : null

/** De quoi chercher une télé ; null quand le navigateur ne sait pas */
export function castRequest(): CastRequest | null {
  const Request = (window as { PresentationRequest?: new (urls: string[]) => CastRequest })
    .PresentationRequest
  try {
    return Request ? new Request([screenUrl()]) : null
  } catch {
    // Page servie en http : la recherche est refusée
    return null
  }
}

/** Côté écran : donne son code à qui l'a ouvert */
export function announceScreenCode(code: string) {
  const opener = window.opener as Window | null
  opener?.postMessage(code, window.location.origin)
  void (navigator as PresentationNavigator).presentation?.receiver?.connectionList
    .then((list) => {
      const send = () => list.connections.forEach((connection) => connection.send(code))
      send()
      list.addEventListener('connectionavailable', send, { once: true })
    })
    .catch(() => {})
}
