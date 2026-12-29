import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import * as Popover from '@radix-ui/react-popover'
import { Cast, MonitorUp, TvMinimal } from 'lucide-react'
import { useGameState } from '@/lib/game/GameContext'
import { castRequest, readScreenCode, screenUrl, type CastRequest } from '@/lib/game/castScreen'
import { getPlayerId } from '@/utils/playerId'
import { getSocket } from '@/utils/socket'
import headerStyles from '@/components/layout/Header.module.scss'
import ds from '@/styles/shared/DesignSystem.module.scss'
import styles from '@/components/layout/CastButton.module.scss'

interface RoomState {
  screen?: { connected: boolean } | null
  players?: { id: string; isHost?: boolean }[]
}

/**
 * « Jouer sur la télé » (N-03), sur chaque page. L'hôte y relie son salon : une télé trouvée
 * par le navigateur, une fenêtre de cet appareil, ou une autre télé par son code. Reliée, elle
 * porte le son et les téléphones deviennent des manettes. Un invité n'a pas ce bouton.
 */
export default function CastButton() {
  const { pathname } = useLocation()
  const { gameState } = useGameState()
  const roomCode = gameState?.roomCode ?? null
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<RoomState>({})
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [cast, setCast] = useState<CastRequest | null>(null)
  // La fenêtre dont on attend le code : un seul par ouverture, « Détacher » ne la relie pas
  const awaited = useRef<Window | null>(null)
  const connection = useRef<{ terminate: () => void } | null>(null)

  const me = state.players?.find((p) => p.id === getPlayerId())
  const isHost = me ? me.isHost === true : gameState?.role === 'host'
  const screen = state.screen

  // L'état du salon : l'écran relié, et qui est l'hôte (il peut changer)
  useEffect(() => {
    setState({})
    setCode('')
    setError(null)
    setPending(false)
    const socket = getSocket()
    if (!roomCode || !socket) return
    const onState = (next: RoomState) => setState((old) => ({ ...old, ...next }))
    const onOk = () => {
      setPending(false)
      setCode('')
      setError(null)
      setOpen(false)
    }
    const onError = (payload: { code?: string }) => {
      // Tout refus libère le champ (salon disparu, hôte remplacé…)
      setPending(false)
      if (payload?.code !== 'SCREEN_CODE_INVALID') return
      setError('Ce code ne marche pas.')
    }
    socket.on('room:state', onState)
    socket.on('screen:paired-ok', onOk)
    socket.on('error', onError)
    return () => {
      socket.off('room:state', onState)
      socket.off('screen:paired-ok', onOk)
      socket.off('error', onError)
    }
  }, [roomCode])

  // Une télé à portée : proposée seulement si le navigateur en voit une
  useEffect(() => {
    if (!open || !roomCode) return
    const request = castRequest()
    let gone = false
    void request
      ?.getAvailability()
      .then((availability) => {
        const update = () => !gone && setCast(availability.value ? request : null)
        update()
        availability.addEventListener('change', update)
      })
      .catch(() => {})
    return () => {
      gone = true
      setCast(null)
    }
  }, [open, roomCode])

  const pair = (value: string) => {
    setPending(true)
    setError(null)
    getSocket()?.emit('screen:pair', { roomCode, code: value })
  }
  const pairRef = useRef(pair)
  pairRef.current = pair

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== awaited.current) return
      const received = readScreenCode(event.data)
      if (!received) return
      awaited.current = null
      pairRef.current(received)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const openHere = () => {
    // Une vraie fenêtre, à glisser sur la télé branchée ; sans salon, un simple onglet
    const opened = window.open(screenUrl(), '_blank', roomCode ? 'popup,width=1280,height=720' : '')
    if (!opened) return setError('Le navigateur a bloqué la fenêtre.')
    if (roomCode) awaited.current = opened
    else setOpen(false)
  }

  const startCast = async () => {
    try {
      const started = await cast!.start()
      connection.current = started
      const onMessage = (event: Event) => {
        const received = readScreenCode((event as MessageEvent).data)
        if (!received) return
        started.removeEventListener('message', onMessage)
        pairRef.current(received)
      }
      started.addEventListener('message', onMessage)
    } catch (err) {
      // Fermer la liste des télés n'est pas une panne
      if (
        (err as DOMException).name !== 'NotAllowedError' &&
        (err as DOMException).name !== 'AbortError'
      )
        setError('La télé ne répond pas.')
    }
  }

  const unpair = () => {
    getSocket()?.emit('screen:unpair', { roomCode })
    connection.current?.terminate()
    connection.current = null
  }

  // Invité : la télé est l'affaire de l'hôte
  if ((roomCode && !isHost) || pathname.startsWith('/rejoindre/')) return null

  const label = screen?.connected ? 'Télé reliée' : 'Jouer sur la télé'
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          className={`${headerStyles.iconBtn} ${screen?.connected ? styles.linked : ''}`}
          aria-label={label}
          title={label}
          data-testid="cast-button"
        >
          <Cast size={20} aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className={`${headerStyles.menu} ${styles.menu}`}
          align="end"
          sideOffset={8}
          collisionPadding={8}
          aria-label="Jouer sur la télé"
          data-testid="screen-pair"
        >
          <p className={styles.title}>Jouer sur la télé</p>
          {screen ? (
            <>
              <p className={styles.status} role="status">
                <TvMinimal size={20} aria-hidden="true" />
                {screen.connected ? 'Télé reliée' : 'Télé déconnectée'}
              </p>
              <button
                type="button"
                className={`${ds.btn} ${ds.btnSecondary} ${styles.unpair}`}
                onClick={unpair}
              >
                Détacher la télé
              </button>
            </>
          ) : (
            <>
              {cast && (
                <button type="button" className={headerStyles.menuItem} onClick={startCast}>
                  <Cast size={20} aria-hidden="true" />
                  Télé à proximité
                </button>
              )}
              <button type="button" className={headerStyles.menuItem} onClick={openHere}>
                <MonitorUp size={20} aria-hidden="true" />
                Cet écran
              </button>
              <div className={styles.other}>
                <p className={styles.otherTitle}>
                  <TvMinimal size={20} aria-hidden="true" />
                  Autre télé
                </p>
                <p className={styles.url} data-testid="screen-url">
                  {screenUrl().replace(/^https?:\/\//, '')}
                </p>
                {roomCode && (
                  <input
                    className={`${ds.input} ${styles.code}`}
                    aria-label="Code affiché sur la télé"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="0000"
                    value={code}
                    // Lecture seule plutôt que désactivé : le curseur reste dans le champ
                    readOnly={pending}
                    onChange={(e) => {
                      const next = e.target.value.replace(/\D/g, '').slice(0, 4)
                      setCode(next)
                      setError(null)
                      // Quatre chiffres suffisent : pas de bouton à trouver
                      if (next.length === 4) pair(next)
                    }}
                    aria-invalid={error ? true : undefined}
                  />
                )}
              </div>
              {error && (
                <p className={styles.error} role="alert">
                  {error}
                </p>
              )}
            </>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
