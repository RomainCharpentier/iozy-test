// Le thème clair dès la première image, sans éclair sombre : lu avant les styles (index.html).
// La suite est dans src/services/settingsService.ts. Un fichier : la CSP refuse un script en ligne.
try {
  const { theme } = JSON.parse(localStorage.getItem('blindtest-settings') || '{}')
  if (
    theme === 'light' ||
    (theme === 'auto' && matchMedia('(prefers-color-scheme: light)').matches)
  )
    document.documentElement.className = 'light-theme'
} catch {
  // Stockage refusé : le sombre, défaut de l'app
}
