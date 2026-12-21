import styles from '@/pages/RoomCreatorPage/ui/ScreenPairPanel.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import { useEffect, useState } from 'react'
import { TvMinimal } from 'lucide-react'
import { getSocket } from '@/utils/socket'

/**
 * Relier l'écran du salon (N-03) : la télé ouvre `/ecran` et affiche 4 chiffres, l'hôte
 * les saisit ici. Une fois relié, le son passe sur la télé et les téléphones deviennent
 * des manettes.
 */
export default function ScreenPairPanel({
  roomCode,
  defaultOpen = false,
}: {
  roomCode: string
  /** Déplié d'office (salon lancé depuis « Sur la télé ») */
  defaultOpen?: boolean
}) {
  const [code, setCode] = useState('')
  const [screen, setScreen] = useState<{ connected: boolean } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  // Replié : un lien « Relier une télé » ; déplié, l'adresse et le code
  const [open, setOpen] = useState(defaultOpen)

  useEffect(() => {
    const socket = getSocket()
    if (!socket) return
    const onState = (state: { screen?: { connected: boolean } | null }) => {
      if (state.screen !== undefined) setScreen(state.screen ?? null)
    }
    const onOk = () => {
      setPending(false)
      setCode('')
      setError(null)
    }
    const onError = (payload: { code?: string }) => {
      if (payload?.code !== 'SCREEN_CODE_INVALID') return
      setPending(false)
      setError('Ce code ne marche pas : vérifie les 4 chiffres affichés sur la télé.')
    }
    socket.on('room:state', onState)
    socket.on('screen:paired-ok', onOk)
    socket.on('error', onError)
    return () => {
      socket.off('room:state', onState)
      socket.off('screen:paired-ok', onOk)
      socket.off('error', onError)
    }
  }, [])

  const pair = () => {
    if (!/^\d{4}$/.test(code)) {
      setError('Le code a 4 chiffres.')
      return
    }
    setPending(true)
    setError(null)
    getSocket()?.emit('screen:pair', { roomCode, code })
  }

  const unpair = () => getSocket()?.emit('screen:unpair', { roomCode })
  // L'adresse à taper sur la télé, sous le préfixe de l'app, comme le lien d'invitation
  const screenUrl = `${window.location.origin}${import.meta.env.BASE_URL}ecran`

  return (
    <div className={styles.panel} data-testid="screen-pair">
      {!screen && !open ? (
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={false}
          onClick={() => setOpen(true)}
        >
          <TvMinimal size={18} aria-hidden="true" />
          Relier une télé
        </button>
      ) : (
        <p className={styles.title}>
          <TvMinimal size={18} aria-hidden="true" />
          Écran de salon
        </p>
      )}
      {screen ? (
        <>
          <p className={styles.status} role="status">
            {screen.connected
              ? 'Télé reliée : le son passe par elle.'
              : 'Télé déconnectée : elle revient dès qu’elle se reconnecte.'}
          </p>
          <button type="button" className={`${ds.btn} ${ds.btnSecondary}`} onClick={unpair}>
            Détacher la télé
          </button>
        </>
      ) : !open ? null : (
        <>
          <p className={styles.url} data-testid="screen-url">
            {screenUrl}
          </p>
          <form
            className={styles.row}
            onSubmit={(e) => {
              e.preventDefault()
              pair()
            }}
          >
            <label className="iozy-sr-only" htmlFor="screen-code">
              Code de la télé
            </label>
            <input
              id="screen-code"
              className={`${ds.input} ${styles.input}`}
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              placeholder="0000"
              autoFocus={defaultOpen}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'screen-code-error' : undefined}
            />
            <button
              type="submit"
              className={`${ds.btn} ${ds.btnSecondary}`}
              disabled={pending || code.length !== 4}
            >
              Relier
            </button>
          </form>
          {error && (
            <p id="screen-code-error" className={styles.error} role="alert">
              {error}
            </p>
          )}
        </>
      )}
    </div>
  )
}
