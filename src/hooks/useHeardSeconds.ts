import { useRef } from 'react'

/**
 * Secondes depuis que l'extrait `key` s'est vraiment fait entendre (0 avant), sans compter la
 * pause. Une reconnexion garde la mesure : le lecteur n'annonce son départ qu'une fois.
 */
export function useHeardSeconds(key: string | undefined, paused: boolean) {
  const ref = useRef<{ key?: string; at: number | null; pausedAt: number | null }>({
    at: null,
    pausedAt: null,
  })
  if (ref.current.key !== key) ref.current = { key, at: null, pausedAt: null }
  const sound = ref.current
  if (paused) {
    sound.pausedAt ??= Date.now()
  } else if (sound.pausedAt !== null) {
    if (sound.at !== null) sound.at += Date.now() - Math.max(sound.at, sound.pausedAt)
    sound.pausedAt = null
  }
  return {
    heard: sound.at === null ? 0 : Math.max(0, (sound.pausedAt ?? Date.now()) - sound.at) / 1000,
    markSound: () => {
      ref.current.at ??= Date.now()
    },
  }
}
