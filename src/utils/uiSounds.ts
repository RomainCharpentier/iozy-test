import { soundManager, type SoundName } from '@/utils/sounds'

const CLICKABLE =
  'a[href], button, summary, input[type="checkbox"], input[type="radio"], [role="button"], [role="tab"], [role="option"], [role^="menuitem"]'

/** Ce qu'un clic vient de faire, lu dans l'état de l'élément une fois l'écran à jour */
function soundOf(el: Element): SoundName {
  const declared = el.getAttribute('data-sound')
  if (declared) return declared as SoundName
  if (el instanceof HTMLAnchorElement) return 'nav'
  if (el.getAttribute('aria-label')?.startsWith('Fermer')) return 'close'
  if (el.matches('[role="radio"], [role="tab"], [role="option"], input[type="radio"]'))
    return 'pick'
  const on =
    el instanceof HTMLInputElement
      ? String(el.checked)
      : (el.getAttribute('aria-pressed') ?? el.getAttribute('aria-checked'))
  if (on) return on === 'false' ? 'off' : 'on'
  const expanded =
    el.parentElement instanceof HTMLDetailsElement && el.tagName === 'SUMMARY'
      ? String(el.parentElement.open)
      : el.getAttribute('aria-expanded')
  if (expanded) return expanded === 'false' ? 'close' : 'open'
  return el.getAttribute('type') === 'submit' ? 'confirm' : 'tap'
}

/**
 * Un son discret à chaque clic utile, sur tout le site, d'après ce que fait l'élément : aller
 * ailleurs, choisir, allumer, ouvrir, fermer, envoyer. `data-sound` en impose un autre. Joué après
 * les composants (clic et envoi de formulaire compris) : l'état est à jour, et un bouton qui a déjà
 * joué le sien n'en a pas deux.
 * `data-ui-silent` tait une zone : on n'habille pas un extrait en cours d'écoute.
 */
export function playUiSoundFor(event: MouseEvent) {
  const el = event.target instanceof Element ? event.target.closest(CLICKABLE) : null
  if (!el || el.getAttribute('aria-disabled') === 'true' || el.closest('[data-ui-silent]')) return
  setTimeout(() => soundManager.playIfQuiet(soundOf(el)))
}

// À la capture : un clic qui fait disparaître son bouton est lu avant
export const installUiSounds = () => document.addEventListener('click', playUiSoundFor, true)
