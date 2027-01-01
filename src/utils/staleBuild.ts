const KEY = 'iozytest-stale-reload'
const RETRY_MS = 60_000

/** Chargements d'avance en cours : leur échec ne recharge pas la page sous les yeux du joueur */
let ignored = 0

export async function ignoringStaleBuild<T>(load: () => Promise<T>): Promise<T> {
  ignored++
  try {
    return await load()
  } finally {
    ignored--
  }
}

/**
 * Un onglet ouvert avant une mise en ligne demande des fichiers qui n'existent plus : on
 * recharge pour prendre la nouvelle version, une fois par minute au plus (vraie panne).
 * Hors ligne, recharger ne ramènerait rien : la page propose de réessayer.
 */
export function reloadOnStaleBuild(reload = () => window.location.reload()) {
  window.addEventListener('vite:preloadError', () => {
    if (ignored > 0 || !navigator.onLine) return
    if (Date.now() - Number(sessionStorage.getItem(KEY)) < RETRY_MS) return
    sessionStorage.setItem(KEY, String(Date.now()))
    reload()
  })
}
