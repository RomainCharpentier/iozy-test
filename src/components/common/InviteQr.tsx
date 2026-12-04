import styles from '@/components/common/InviteQr.module.scss'
import { useMemo } from 'react'
import QRCode from 'qrcode'

/**
 * Le QR d'invitation (UX-02), dessiné en SVG à partir de la matrice : ses modules
 * prennent la couleur du texte de la tuile (`currentColor`), posée sur un fond clair
 * en clair comme en sombre (un lecteur de QR lit mieux le sombre sur clair).
 */
export default function InviteQr({ value, size = 168 }: { value: string; size?: number }) {
  const path = useMemo(() => {
    try {
      const qr = QRCode.create(value, { errorCorrectionLevel: 'M' })
      const count = qr.modules.size
      let d = ''
      for (let row = 0; row < count; row++) {
        for (let col = 0; col < count; col++) {
          if (qr.modules.get(row, col)) d += `M${col} ${row}h1v1h-1z`
        }
      }
      return { d, count }
    } catch {
      return null
    }
  }, [value])

  if (!path) return null
  // Zone calme de 2 modules autour, exigée par les lecteurs
  const margin = 2
  const box = path.count + margin * 2

  return (
    <span className={styles.tile}>
      <svg
        width={size}
        height={size}
        viewBox={`${-margin} ${-margin} ${box} ${box}`}
        role="img"
        aria-label="QR code du lien d'invitation"
        shapeRendering="crispEdges"
      >
        <path d={path.d} fill="currentColor" />
      </svg>
    </span>
  )
}
