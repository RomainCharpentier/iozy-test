import { useSyncExternalStore } from 'react'

/** Le thème vit sur <html> (classe posée par settingsService) : on l'observe
 *  là plutôt que de dupliquer un état, pour que l'en-tête et la page Réglages
 *  ne se contredisent jamais. */
function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}

function isLightTheme(): boolean {
  return document.documentElement.classList.contains('light-theme')
}

/** Le thème courant de l'app (classe de <html>), pour qui doit le suivre : l'en-tête, les toasts. */
export function useIsLightTheme(): boolean {
  return useSyncExternalStore(subscribe, isLightTheme, () => false)
}
