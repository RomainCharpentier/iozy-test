import styles from '@/App.module.scss'
import { lazy, Suspense, useEffect } from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useLocation,
  useSearchParams,
} from 'react-router-dom'
import { Toaster } from 'sonner'
import { MapPinOff } from 'lucide-react'
import { GameProvider, useGameState } from '@/lib/game/GameContext'
import { loadResume } from '@/lib/game/resume'
import { UpdateNotification } from '@/components/common/UpdateNotification'
import ErrorBoundary from '@/components/common/ErrorBoundary'
import AppShell from '@/components/layout/AppShell'
import { AccountProvider } from '@/lib/account/GameAccount'
import { useIsLightTheme } from '@/components/layout/ThemeButton'
import Stage, { StageChibi } from '@/components/common/Stage'
import ds from '@/styles/shared/DesignSystem.module.scss'

const HomePage = lazy(() => import('@/pages/HomePage/HomePage'))
const InvitePage = lazy(() => import('@/pages/InvitePage/InvitePage'))
const SalonPage = lazy(() => import('@/pages/SalonPage/SalonPage'))
const EditorPage = lazy(() => import('@/pages/EditorPage/EditorPage'))
const VideoImportPage = lazy(() => import('@/pages/EditorPage/VideoImportPage'))
const SettingsPage = lazy(() => import('@/pages/SettingsPage/SettingsPage'))
const ScreenPage = lazy(() => import('@/pages/ScreenPage/ScreenPage'))
const ProfilePage = lazy(() => import('@/pages/ProfilePage/ProfilePage'))
const EveningPage = lazy(() => import('@/pages/EveningsPage/EveningPage'))
const UsersPage = lazy(() => import('@/pages/UsersPage/UsersPage'))
const AvatarLabPage = lazy(() => import('@/pages/AvatarLabPage/AvatarLabPage'))
const SkinWorkshopPage = lazy(() => import('@/pages/SkinWorkshopPage/SkinWorkshopPage'))

/** En partie, la coquille s'efface : l'écran de jeu occupe tout (phase 4 : `/salon/:code`). */
export function useInGame(): boolean {
  const { pathname } = useLocation()
  const { gameState } = useGameState()
  return pathname.startsWith('/salon/') && gameState?.stage === 'game'
}

/** Anciennes adresses (avant la phase 4), gardées un an : elles mènent au même endroit. */
function LegacyJoinRedirect() {
  const [params] = useSearchParams()
  const room = params.get('room')
  return <Navigate to={room ? `/rejoindre/${room.toUpperCase()}` : '/'} replace />
}

function LegacyGameRedirect() {
  const resume = loadResume()
  return <Navigate to={resume ? `/salon/${resume.roomCode}` : '/'} replace />
}

function LegacyEditorImportRedirect() {
  const { search } = useLocation()
  return <Navigate to={`/editeur/importer${search}`} replace />
}

/** Une adresse inconnue le dit (UX-23), au lieu de renvoyer à l'accueil sans un mot. */
function NotFoundPage() {
  useEffect(() => {
    document.title = 'Page introuvable · IozyTest'
  }, [])
  return (
    <Stage figure={<StageChibi pose="sad" />} labelledBy="not-found-title">
      <p className={styles.notFoundKicker}>
        <MapPinOff size={16} aria-hidden="true" />
        Erreur 404
      </p>
      <h1 id="not-found-title" className={styles.notFoundTitle}>
        Cette page n’existe pas
      </h1>
      <Link to="/" className={`${ds.btn} ${ds.btnPrimary} ${styles.notFoundAction}`}>
        Retour à l’accueil
      </Link>
    </Stage>
  )
}

/** Les toasts suivent le thème de l'app ; leurs couleurs viennent de la charte
 *  (styles/charte.css, « Toasts »). Posés sous l'en-tête, pas sur le compte (P1-5). */
function AppToaster() {
  const light = useIsLightTheme()
  return (
    <Toaster
      theme={light ? 'light' : 'dark'}
      position="top-right"
      offset={{ top: 92, right: 24 }}
      mobileOffset={{ top: 80, left: 12, right: 12 }}
      closeButton
    />
  )
}

function App() {
  return (
    <GameProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
        <AppToaster />
        <UpdateNotification />
        {/* Qui est connecté (le compte du jeu), demandé une fois avant tout : son
            pseudo est le nom de joueur, son avatar celui des parties. */}
        <AccountProvider>
          {/* La coquille (en-tête, grille, barre au pouce) habille tout sauf la
            partie et la porte d'entrée, qui gardent l'ancien conteneur. */}
          <AppShell>
            <ErrorBoundary>
              <Suspense
                fallback={
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                      minHeight: '100vh',
                      color: 'var(--text-color)',
                    }}
                  >
                    <div style={{ textAlign: 'center' }}>
                      <div className={styles.spinner} style={{ margin: '0 auto 1rem' }} />
                      <p>Chargement...</p>
                    </div>
                  </div>
                }
              >
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/rejoindre/:code" element={<InvitePage />} />
                  <Route path="/salon/:code" element={<SalonPage />} />
                  <Route path="/editeur" element={<EditorPage />} />
                  <Route path="/editeur/importer" element={<VideoImportPage />} />
                  <Route path="/utilisateurs" element={<UsersPage />} />
                  <Route path="/atelier-avatars" element={<AvatarLabPage />} />
                  <Route path="/atelier-skins" element={<SkinWorkshopPage />} />
                  <Route path="/reglages" element={<SettingsPage />} />
                  <Route path="/ecran" element={<ScreenPage />} />
                  <Route path="/profil" element={<ProfilePage />} />
                  <Route
                    path="/soirees"
                    element={<Navigate to="/profil?onglet=parties" replace />}
                  />
                  <Route path="/soirees/:id" element={<EveningPage />} />
                  {/* Anciennes adresses */}
                  <Route path="/username" element={<Navigate to="/" replace />} />
                  <Route path="/categories" element={<Navigate to="/" replace />} />
                  <Route path="/room/create" element={<Navigate to="/" replace />} />
                  <Route path="/room/join" element={<LegacyJoinRedirect />} />
                  <Route path="/game" element={<LegacyGameRedirect />} />
                  <Route path="/editor" element={<Navigate to="/editeur" replace />} />
                  <Route path="/packs/importer" element={<LegacyEditorImportRedirect />} />
                  <Route path="/packs/joueurs" element={<Navigate to="/utilisateurs" replace />} />
                  <Route path="/packs/*" element={<Navigate to="/editeur" replace />} />
                  <Route path="/editor/import-video" element={<LegacyEditorImportRedirect />} />
                  <Route path="/settings" element={<Navigate to="/reglages" replace />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Suspense>
            </ErrorBoundary>
          </AppShell>
        </AccountProvider>
      </BrowserRouter>
    </GameProvider>
  )
}

export default App
