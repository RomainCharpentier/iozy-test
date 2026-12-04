import PacksShell, { type PacksSection } from '@/pages/PacksPage/PacksShell'
import PackLibrary from '@/pages/PacksPage/PackLibrary'
import HealthPanel from '@/pages/PacksPage/HealthPanel'
import TrashPanel from '@/pages/PacksPage/TrashPanel'
import PlayersPanel from '@/pages/PacksPage/PlayersPanel'
import EditorPage from '@/pages/EditorPage/EditorPage'

/** Les rayons de `/packs` : bibliothèque, banque entière, « À vérifier », corbeille, joueurs. */
export default function PacksPage({ section }: { section: PacksSection }) {
  return (
    <PacksShell section={section}>
      {section === 'packs' ? (
        <PackLibrary />
      ) : section === 'bank' ? (
        <EditorPage />
      ) : section === 'health' ? (
        <HealthPanel />
      ) : section === 'players' ? (
        <PlayersPanel />
      ) : (
        <TrashPanel />
      )}
    </PacksShell>
  )
}
