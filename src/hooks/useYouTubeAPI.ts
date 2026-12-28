import { useEffect, useState } from 'react'

// Types pour l'API YouTube IFrame Player
declare global {
  interface Window {
    YT: {
      Player: new (elementId: string, config: YT.PlayerOptions) => YT.Player
      PlayerState: {
        UNSTARTED: -1
        ENDED: 0
        PLAYING: 1
        PAUSED: 2
        BUFFERING: 3
        CUED: 5
      }
      ready: (callback: () => void) => void
    }
    onYouTubeIframeAPIReady: () => void
  }
}

interface UseYouTubeAPIReturn {
  isReady: boolean
  YT: typeof window.YT | null
  error: Error | null
}

// Gestion globale du callback YouTube API
const apiReadyCallbacks: Set<() => void> = new Set()
let scriptLoading = false
let scriptLoaded = false

/**
 * Hook pour charger l'API YouTube IFrame Player
 * @returns {UseYouTubeAPIReturn} État de chargement de l'API
 */
export function useYouTubeAPI(): UseYouTubeAPIReturn {
  const [isReady, setIsReady] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    // Si l'API est déjà chargée
    if (window.YT && window.YT.Player) {
      setIsReady(true)
      return
    }

    // Appelé au chargement comme à l'échec : un lecteur monté entre-temps doit aussi l'apprendre
    const callback = () => {
      if (window.YT && window.YT.Player) setIsReady(true)
      else setError(new Error('Failed to load YouTube IFrame API'))
    }
    apiReadyCallbacks.add(callback)
    const cleanup = () => {
      apiReadyCallbacks.delete(callback)
    }

    // Le script est déjà là, ou en route
    if (scriptLoaded || scriptLoading) return cleanup

    // Charger le script de l'API YouTube
    scriptLoading = true
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.async = true
    script.defer = true

    script.onerror = () => {
      scriptLoading = false
      apiReadyCallbacks.forEach((cb) => cb())
      apiReadyCallbacks.clear()
    }

    // Callback global quand l'API est prête
    window.onYouTubeIframeAPIReady = () => {
      scriptLoaded = true
      scriptLoading = false
      // Appeler tous les callbacks enregistrés
      apiReadyCallbacks.forEach((cb) => cb())
      apiReadyCallbacks.clear()
    }

    document.head.appendChild(script)
    return cleanup
  }, [])

  return {
    isReady,
    YT: window.YT || null,
    error,
  }
}
