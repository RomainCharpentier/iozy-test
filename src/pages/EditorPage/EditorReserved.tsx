import { Lock } from 'lucide-react'
import BackLink from '@/components/common/BackLink'
import EmptyState from '@/components/common/EmptyState'
import ds from '@/styles/shared/DesignSystem.module.scss'

/** La banque est réservée à qui peut l'éditer (A-12) : les autres voient pourquoi */
export default function EditorReserved() {
  // Servie sous /test à côté d'IozyCore, la connexion se fait à la racine du site
  const canSignIn = import.meta.env.BASE_URL !== '/'
  return (
    <>
      <BackLink to="/" label="Jouer" />
      <EmptyState
        icon={Lock}
        title="Réservé à l’éditeur de la banque"
        action={
          canSignIn ? (
            <a className={`${ds.btn} ${ds.btnPrimary}`} href="/">
              Se connecter
            </a>
          ) : undefined
        }
      />
    </>
  )
}
