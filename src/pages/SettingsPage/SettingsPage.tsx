import { useEffect } from 'react'
import SettingsMenu from '@/pages/SettingsPage/SettingsMenu'

export default function SettingsPage() {
  useEffect(() => {
    document.title = 'Réglages · IozyTest'
  }, [])
  return <SettingsMenu />
}
