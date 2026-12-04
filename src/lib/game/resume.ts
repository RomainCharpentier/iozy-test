/**
 * Reprise d'une partie après un rechargement (A-13). Le contexte de jeu vit en
 * mémoire et se perd au rechargement ; l'onglet garde donc, dans
 * `sessionStorage` (propre à l'onglet, perdu à sa fermeture), le salon où il
 * joue. Au retour sur /game, la partie s'y raccroche avec le jeton de session
 * (`room:rejoin`), comme après une coupure réseau : même place, même score.
 */
const RESUME_KEY = 'iozytest-partie-en-cours'
/** Au-delà, le salon a toutes les chances d'avoir disparu : on ne tente rien. */
export const RESUME_MAX_AGE_MS = 30 * 60 * 1000

export interface ResumeInfo {
  roomCode: string
  playerName: string
  savedAt: number
}

/** Retient le salon de cet onglet (appelé à chaque entrée dans une partie en ligne). */
export function saveResume(roomCode: string, playerName: string | undefined): void {
  try {
    const info: ResumeInfo = { roomCode, playerName: playerName ?? '', savedAt: Date.now() }
    sessionStorage.setItem(RESUME_KEY, JSON.stringify(info))
  } catch {
    // sessionStorage indisponible : un rechargement ramènera à l'accueil, comme avant
  }
}

/** Le salon à reprendre, ou null (rien, illisible ou trop ancien). */
export function loadResume(now: number = Date.now()): ResumeInfo | null {
  try {
    const raw = sessionStorage.getItem(RESUME_KEY)
    if (!raw) return null
    const info = JSON.parse(raw) as Partial<ResumeInfo>
    if (typeof info.roomCode !== 'string' || !info.roomCode) return null
    if (typeof info.savedAt !== 'number' || now - info.savedAt > RESUME_MAX_AGE_MS) {
      clearResume()
      return null
    }
    return {
      roomCode: info.roomCode,
      playerName: typeof info.playerName === 'string' ? info.playerName : '',
      savedAt: info.savedAt,
    }
  } catch {
    return null
  }
}

/** Oublie la partie (départ volontaire, fin, salon disparu) : une seule tentative de reprise. */
export function clearResume(): void {
  try {
    sessionStorage.removeItem(RESUME_KEY)
  } catch {
    // rien à faire
  }
}
