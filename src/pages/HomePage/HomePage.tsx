import styles from '@/pages/HomePage/HomePage.module.scss'
import { useEffect } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import HomeStage from '@/pages/HomePage/HomeStage'
import Universes from '@/pages/HomePage/Universes'
import Daily from '@/pages/HomePage/Daily'
import Replay from '@/pages/HomePage/Replay'
import PublicRooms from '@/pages/HomePage/PublicRooms'
import { loadCategories } from '@/services/categoryService'
import { useKept } from '@/hooks/useKept'
import { DEFAULT_CATEGORIES, type Category, type CategoryInfo } from '@/types'
import type { RoomPreset } from '@/lib/game/GameContext'
import { useCreateRoom } from '@/lib/game/useCreateRoom'
import { normalizeRoomCode } from '@/services/roomService'
import { recentBeside, type RecentGame } from '@/lib/game/recentGames'
import { usePrefs } from '@/lib/account/usePrefs'

/** Ce qu'une partie gardée règle dans le salon, en plus des thèmes, du nombre et du chrono */
const presetOf = (g: RecentGame): RoomPreset => ({
  solo: g.solo,
  rules: g.rules,
  teams: g.teams,
  hostPlays: g.hostPlays,
  difficulty: g.difficulty,
  isPublic: g.isPublic,
  maxPlayers: g.maxPlayers,
  lateJoin: g.lateJoin,
})

/**
 * L'accueil (maquettes du 2026-12-29) : la scène (le joueur, ses amis, les trois façons
 * d'entrer), les univers, puis le thème du jour, « Rejouer » et les salons publics.
 * Aucune page avant lui : le nom se demande au premier geste qui en a besoin.
 */
export default function HomePage() {
  const [searchParams] = useSearchParams()
  const roomParam = searchParams.get('room')
  const { prefs } = usePrefs()
  const { bank, readBank, isPreparing, createRoom, invite, ensureName, sheet } =
    useCreateRoom(!roomParam)
  const [infos, setInfos] = useKept<CategoryInfo[]>('categories', DEFAULT_CATEGORIES)

  useEffect(() => {
    document.title = 'On joue ? · IozyTest'
  }, [])

  useEffect(() => {
    if (roomParam) return
    let cancelled = false
    loadCategories().then((list) => {
      if (!cancelled && list.length > 0) setInfos(list)
    })
    return () => {
      cancelled = true
    }
  }, [roomParam, setInfos])

  // Ancien lien d'invitation (`/?room=CODE`) : la page d'invitation
  if (roomParam) {
    return <Navigate to={`/rejoindre/${normalizeRoomCode(roomParam)}`} replace />
  }

  const empty = bank?.total === 0
  const disabled = isPreparing || empty
  const playThemes = (themes: Category[]) => ensureName((name) => createRoom(name, themes))
  const hasReplay = prefs.gameTypes.length > 0 || recentBeside(prefs.gameTypes).length > 0

  return (
    <div className={styles.home}>
      <HomeStage
        disabled={disabled}
        busy={isPreparing}
        status={
          empty ? (
            <>
              La banque est vide. <Link to="/bibliotheque">Ouvrir la bibliothèque</Link>
            </>
          ) : bank === null ? (
            <>
              La banque d’extraits ne répond pas pour l’instant.{' '}
              <button type="button" onClick={readBank}>
                Réessayer
              </button>
            </>
          ) : undefined
        }
        onCreate={() => ensureName(createRoom)}
        onSolo={() =>
          ensureName((name) => createRoom(name, undefined, { solo: true, lateJoin: false }))
        }
        onInvite={invite}
      />
      {bank !== null && !empty && (
        <Universes summary={bank} infos={infos} disabled={isPreparing} onPlay={playThemes} />
      )}
      <div className={styles.shelves} data-replay={hasReplay || undefined}>
        {bank !== null && (
          <Daily summary={bank} infos={infos} disabled={isPreparing} onPlay={playThemes} />
        )}
        <Replay
          summary={bank}
          infos={infos}
          disabled={disabled}
          onPlay={(game) =>
            ensureName((name) =>
              createRoom(name, game.categories, presetOf(game), {
                questionCount: game.questionCount,
                timeLimit: game.timeLimit,
              })
            )
          }
        />
        <PublicRooms
          summary={bank}
          infos={infos}
          columns={hasReplay ? 3 : 4}
          disabled={disabled}
          onOpen={() => ensureName((name) => createRoom(name, undefined, { isPublic: true }))}
        />
      </div>
      {sheet}
    </div>
  )
}
