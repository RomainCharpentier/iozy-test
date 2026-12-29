import { soundManager } from '@/utils/sounds'

const CLICKABLE =
  'a[href], button, summary, input[type="checkbox"], input[type="radio"], [role="button"], [role="tab"], [role="option"], [role^="menuitem"]'

/**
 * Un son discret à chaque clic utile, sur tout le site : lien, bouton, case. Écouté sur le document,
 * donc après les composants : un bouton qui a déjà joué le sien n'en a pas deux (`playUi`).
 * `data-ui-silent` tait une zone : on n'habille pas un extrait en cours d'écoute.
 */
export function playUiSoundFor(event: MouseEvent) {
  const el = event.target instanceof Element ? event.target.closest(CLICKABLE) : null
  if (!el || el.getAttribute('aria-disabled') === 'true' || el.closest('[data-ui-silent]')) return
  if (el instanceof HTMLAnchorElement) soundManager.playUi('nav')
  else if (el instanceof HTMLInputElement && el.type === 'checkbox')
    soundManager.playUi(el.checked ? 'on' : 'off')
  else soundManager.playUi('tap')
}

export const installUiSounds = () => document.addEventListener('click', playUiSoundFor)
