import PacksShell, { type PacksSection } from '@/pages/PacksPage/PacksShell'
import PackLibrary from '@/pages/PacksPage/PackLibrary'
import EditorPage from '@/pages/EditorPage/EditorPage'

/** Les rayons de l'éditeur (`/packs`) : les packs, tous les extraits. */
export default function PacksPage({ section }: { section: PacksSection }) {
  return (
    <PacksShell section={section}>
      {section === 'packs' ? <PackLibrary /> : <EditorPage />}
    </PacksShell>
  )
}
