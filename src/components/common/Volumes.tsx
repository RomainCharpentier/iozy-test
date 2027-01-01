import styles from '@/components/common/Volumes.module.scss'
import type { CSSProperties } from 'react'
import { toggleMediaMuted, useMediaMuted } from '@/hooks/useMediaMuted'
import { setMediaVolume, useMediaVolume } from '@/hooks/useMediaVolume'
import { useSetting } from '@/hooks/useSetting'
import { settingsService } from '@/services/settingsService'
import { soundManager } from '@/utils/sounds'

/** Une onde sonore de `bars` barres, en masque : la couleur vient de la piste */
function waveMask(bars: number): string {
  const rects = Array.from({ length: bars }, (_, k) => {
    const swell =
      Math.sin(k * 0.61) * 0.55 + Math.sin(k * 1.37 + 1) * 0.3 + Math.sin(k * 2.9) * 0.15
    const height = 7 + 31 * Math.abs(swell)
    return `<rect x="${k * 6}" y="${(20 - height / 2).toFixed(1)}" width="3" height="${height.toFixed(1)}" rx="1.5"/>`
  }).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${bars * 6 - 3} 40" preserveAspectRatio="none">${rects}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

const SHORT_WAVE = waveMask(21)
const LONG_WAVE = waveMask(52)

interface VolumeProps {
  label: string
  name: string
  value: number
  off?: boolean
  wide: boolean
  onChange: (value: number) => void
  testId?: string
}

function Volume({ label, name, value, off, wide, onChange, testId }: VolumeProps) {
  const style = { '--v': `${value}%`, '--wave': wide ? LONG_WAVE : SHORT_WAVE } as CSSProperties
  return (
    <label className={`${styles.volume} ${wide ? styles.wide : ''}`} style={style} data-off={off}>
      <span>{label}</span>
      <span className={styles.track}>
        <i aria-hidden="true" />
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={name}
          data-testid={testId}
        />
      </span>
      <output>{value}</output>
    </label>
  )
}

/** Les deux volumes, dans le menu de l'en-tête (`wide` : en grand, sur la page Réglages) */
export default function Volumes({ wide = false }: { wide?: boolean }) {
  const media = useMediaVolume()
  const muted = useMediaMuted()
  const effects = useSetting('soundVolume')
  const effectsOn = useSetting('soundEnabled')
  return (
    <>
      <Volume
        label="Extraits"
        name="Volume des extraits"
        value={media}
        off={muted}
        wide={wide}
        onChange={(value) => {
          setMediaVolume(value)
          if (muted) toggleMediaMuted()
        }}
        testId="volume-slider"
      />
      <Volume
        label="Effets"
        name="Volume des effets"
        value={effectsOn ? effects : 0}
        wide={wide}
        onChange={(soundVolume) => {
          // Les effets coupés autrefois par l'interrupteur se rallument ici
          settingsService.saveSettings({ soundVolume, soundEnabled: true })
          soundManager.playIfQuiet('notch')
        }}
      />
    </>
  )
}
