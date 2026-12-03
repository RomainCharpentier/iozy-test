import { Link } from 'react-router-dom'
import { LogoMark } from '@/components/common/Logo'
import styles from '@/components/layout/AppShell.module.scss'

/** La marque de l'en-tête : la tuile « Onde » et le nom en minuscules,
 *  « iozy » en encre et « test » en accent (le « I » capitale se lirait « l »). */
export function WordmarkContent() {
  return (
    <>
      <LogoMark size={28} className={styles.wordmarkMark} />
      <span>
        iozy<span className={styles.wordmarkAccent}>test</span>
      </span>
    </>
  )
}

export default function Wordmark() {
  return (
    <Link to="/" className={styles.wordmark} aria-label="IozyTest — accueil">
      <WordmarkContent />
    </Link>
  )
}
