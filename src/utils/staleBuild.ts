const KEY = 'iozytest-stale-reload'
const RETRY_MS = 60_000

/**
 * Un onglet ouvert avant une mise en ligne demande des fichiers qui n'existent plus : on
 * recharge pour prendre la nouvelle version, une fois par minute au plus (vraie panne).
 */
export function reloadOnStaleBuild(reload = () => window.location.reload()) {
  window.addEventListener('vite:preloadError', () => {
    if (Date.now() - Number(sessionStorage.getItem(KEY)) < RETRY_MS) return
    sessionStorage.setItem(KEY, String(Date.now()))
    reload()
  })
}
