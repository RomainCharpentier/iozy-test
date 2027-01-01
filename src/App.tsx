import styles from '@/App.module.scss'
import { lazy, Suspense, useEffect, useRef } from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useLocation,
  useSearchParams,
} from 'react-router-dom'
import { Toaster, useSonner } from 'sonner'
import { House } from 'lucide-react'
import { GameProvider } from '@/lib/game/GameContext'
import { loadResume } from '@/lib/game/resume'
import { UpdateNotification } from '@/components/common/UpdateNotification'
import ErrorBoundary from '@/components/common/ErrorBoundary'
import AppShell from '@/components/layout/AppShell'
import { AccountProvider } from '@/lib/account/GameAccount'
import { FriendsProvider } from '@/lib/account/Friends'
import { soundManager } from '@/utils/sounds'
import { useIsLightTheme } from '@/hooks/useIsLightTheme'
import LostScene from '@/components/common/LostScene'
import ds from '@/styles/shared/DesignSystem.module.scss'

const HomePage = lazy(() => import('@/pages/HomePage/HomePage'))
const InvitePage = lazy(() => import('@/pages/InvitePage/InvitePage'))
const SalonPage = lazy(() => import('@/pages/SalonPage/SalonPage'))
const ThemesPage = lazy(() => import('@/pages/EditorPage/ThemesPage'))
const VideoImportPage = lazy(() => import('@/pages/EditorPage/VideoImportPage'))
const SettingsPage = lazy(() => import('@/pages/SettingsPage/SettingsPage'))
const ScreenPage = lazy(() => import('@/pages/ScreenPage/ScreenPage'))
const ProfilePage = lazy(() => import('@/pages/ProfilePage/ProfilePage'))
const LibraryPage = lazy(() => import('@/pages/LibraryPage/LibraryPage'))
const ProposePage = lazy(() => import('@/pages/LibraryPage/ProposePage'))
const ProposalsPage = lazy(() => import('@/pages/EditorPage/ProposalsPage'))
const FriendsPage = lazy(() => import('@/pages/FriendsPage/FriendsPage'))
const EveningsPage = lazy(() => import('@/pages/EveningsPage/EveningsPage'))
const EveningPage = lazy(() => import('@/pages/EveningsPage/EveningPage'))
const UsersPage = lazy(() => import('@/pages/UsersPage/UsersPage'))
const AvatarLabPage = lazy(() => import('@/pages/AvatarLabPage/AvatarLabPage'))
const SkinWorkshopPage = lazy(() => import('@/pages/SkinWorkshopPage/SkinWorkshopPage'))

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
    <LostScene title="Cette page n’existe pas">
      <Link to="/" className={`${ds.btn} ${ds.btnPrimary}`}>
        <House size={20} aria-hidden="true" />
        Retour à l’accueil
      </Link>
    </LostScene>
  )
}

/** Les toasts suivent le thème de l'app ; leurs couleurs viennent de la charte
 *  (styles/charte.css, « Toasts »). Posés sous l'en-tête, pas sur le compte (P1-5). */
function AppToaster() {
  const light = useIsLightTheme()
  // Une réussite et un refus s'entendent aussi, une fois chacun
  const { toasts } = useSonner()
  const heard = useRef(new Set<number | string>())
  useEffect(() => {
    for (const { id, type } of toasts) {
      if (heard.current.has(id) || (type !== 'success' && type !== 'error')) continue
      heard.current.add(id)
      soundManager.playIfQuiet(type === 'error' ? 'error' : 'saved')
    }
  }, [toasts])
  return (
    <Toaster
      theme={light ? 'light' : 'dark'}
      position="top-right"
      offset={{ top: 84, right: 24 }}
      mobileOffset={{ top: 70, left: 12, right: 12 }}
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
          <FriendsProvider>
            {/* La coquille (en-tête, grille, barre au pouce) habille tout, sauf la télé. */}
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
                    <Route path="/editeur/themes" element={<ThemesPage />} />
                    <Route path="/editeur/importer" element={<VideoImportPage />} />
                    <Route path="/editeur/propositions" element={<ProposalsPage />} />
                    <Route path="/utilisateurs" element={<UsersPage />} />
                    <Route path="/atelier-avatars" element={<AvatarLabPage />} />
                    <Route path="/atelier-skins" element={<SkinWorkshopPage />} />
                    <Route path="/reglages" element={<SettingsPage />} />
                    <Route path="/ecran" element={<ScreenPage />} />
                    <Route path="/profil" element={<ProfilePage />} />
                    <Route path="/bibliotheque" element={<LibraryPage />} />
                    <Route path="/bibliotheque/proposer" element={<ProposePage />} />
                    <Route path="/amis" element={<FriendsPage />} />
                    <Route path="/soirees" element={<EveningsPage />} />
                    <Route path="/soirees/:id" element={<EveningPage />} />
                    {/* Anciennes adresses */}
                    <Route path="/username" element={<Navigate to="/" replace />} />
                    <Route path="/categories" element={<Navigate to="/" replace />} />
                    <Route path="/room/create" element={<Navigate to="/" replace />} />
                    <Route path="/room/join" element={<LegacyJoinRedirect />} />
                    <Route path="/game" element={<LegacyGameRedirect />} />
                    <Route path="/editeur" element={<Navigate to="/bibliotheque" replace />} />
                    <Route path="/editor" element={<Navigate to="/bibliotheque" replace />} />
                    <Route path="/packs/importer" element={<LegacyEditorImportRedirect />} />
                    <Route
                      path="/packs/joueurs"
                      element={<Navigate to="/utilisateurs" replace />}
                    />
                    <Route path="/packs/*" element={<Navigate to="/bibliotheque" replace />} />
                    <Route path="/editor/import-video" element={<LegacyEditorImportRedirect />} />
                    <Route path="/settings" element={<Navigate to="/reglages" replace />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </Suspense>
              </ErrorBoundary>
            </AppShell>
          </FriendsProvider>
        </AccountProvider>
      </BrowserRouter>
    </GameProvider>
  )
}

export default App
