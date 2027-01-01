import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import CategoryManager from '@/pages/EditorPage/CategoryManager'
import EditorReserved from '@/pages/EditorPage/EditorReserved'
import { useCanEdit } from '@/hooks/useCanEdit'

/** `/editeur/themes` : les thèmes de la banque, à créer, renommer ou retirer. */
export default function ThemesPage() {
  const navigate = useNavigate()
  const canEdit = useCanEdit()
  useEffect(() => {
    document.title = 'Thèmes · IozyTest'
  }, [])
  if (canEdit === undefined) return null
  return canEdit ? <CategoryManager onBack={() => navigate('/bibliotheque')} /> : <EditorReserved />
}
