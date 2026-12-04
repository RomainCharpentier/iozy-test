import ds from '@/styles/shared/DesignSystem.module.scss'
import styles from '@/pages/RoomCreatorPage/ui/RoomConfigPanel.module.scss'
import { ArrowLeft, Check, Play } from 'lucide-react'
import { type Category, type CategoryInfo, DEFAULT_CATEGORIES } from '@/types'
import { loadCategories } from '@/services/categoryService'
import { loadBankSummary } from '@/services/bankService'
import { TIMING } from '@/services/gameService'
import { soundManager } from '@/utils/sounds'
import SectionHeader from '@/components/common/SectionHeader'
import { useState, useEffect } from 'react'
import { type GameRules, describeGame, describeRules } from '@/lib/game/rules'
import { DIFFICULTY_CHOICES, type GameDifficulty } from '@/services/eveningService'
import { TEAM_COUNTS } from '@/lib/game/teams'
import type { PackSummary } from '@/services/packService'

interface RoomConfigPanelProps {
  /** Thèmes cochés. */
  categories: Category[]
  /** Sans ce rappel, les thèmes s'affichent sans pouvoir être changés. */
  onCategoriesChange?: (categories: Category[]) => void
  timeLimit: number
  questionCount: number
  availableQuestionsCount: number
  onTimeLimitChange: (limit: number) => void
  onQuestionCountChange: (count: number) => void
  onStartGame: () => void
  onBack: () => void
  canStart: boolean
  startError: string | null
  /** Une ligne qui informe sans bloquer, sous le bouton (UX-02 : qui n'a pas testé son son) */
  startNote?: string | null
  isStarting?: boolean
  /** Règles de la partie en ligne ; absentes en solo */
  rules?: GameRules
  onRulesChange?: (rules: GameRules) => void
  /** Les packs de la bibliothèque (N-01) : la partie peut se tirer dans des packs */
  packs?: PackSummary[]
  /** Packs choisis ; vide = tirage par thèmes */
  selectedPackIds?: string[]
  onPacksChange?: (packIds: string[]) => void
  /** L'hôte joue (défaut) ou anime : il voit la réponse et pilote la manche (DR-10) */
  hostPlays?: boolean
  onHostPlaysChange?: (hostPlays: boolean) => void
  /** Niveau de la partie (D-02) : selon la réussite passée des extraits */
  difficulty?: GameDifficulty
  onDifficultyChange?: (difficulty: GameDifficulty) => void
  /** Équipes (N-04) : 0, 2, 3 ou 4 */
  teams?: number
  onTeamsChange?: (teams: number) => void
  /** Salon public : listé sur l'accueil de tous, plafonné en joueurs */
  isPublic?: boolean
  onPublicChange?: (isPublic: boolean) => void
}

/** Le plafond d'un salon public (même valeur que `PUBLIC_MAX_PLAYERS` côté serveur) */
export const PUBLIC_MAX_PLAYERS = 12

export default function RoomConfigPanel({
  categories: selectedCategories,
  onCategoriesChange,
  timeLimit,
  questionCount: rawQuestionCount,
  availableQuestionsCount: rawAvailableCount,
  onTimeLimitChange,
  onQuestionCountChange,
  onStartGame,
  onBack,
  canStart,
  startError,
  startNote = null,
  isStarting = false,
  rules,
  onRulesChange,
  packs = [],
  selectedPackIds = [],
  onPacksChange,
  hostPlays = true,
  onHostPlaysChange,
  difficulty = 'mixed',
  onDifficultyChange,
  teams = 0,
  onTeamsChange,
  isPublic = false,
  onPublicChange,
}: RoomConfigPanelProps) {
  // D'où se tirent les extraits : les thèmes cochés, ou des packs
  const [source, setSource] = useState<'themes' | 'packs'>(
    selectedPackIds.length > 0 ? 'packs' : 'themes'
  )
  useEffect(() => {
    if (selectedPackIds.length > 0) setSource('packs')
  }, [selectedPackIds.length])
  const canChoosePacks = !!onPacksChange && packs.some((p) => p.count > 0)
  const usePacks = source === 'packs' && (canChoosePacks || selectedPackIds.length > 0)
  const chosenPacks = packs.filter((p) => selectedPackIds.includes(p.id))
  const togglePack = (id: string) => {
    if (!onPacksChange) return
    soundManager.playClick()
    onPacksChange(
      selectedPackIds.includes(id)
        ? selectedPackIds.filter((p) => p !== id)
        : [...selectedPackIds, id]
    )
  }
  const chooseSource = (next: 'themes' | 'packs') => {
    soundManager.playClick()
    setSource(next)
    if (next === 'themes' && selectedPackIds.length > 0) onPacksChange?.([])
  }
  const [categoryInfos, setCategoryInfos] = useState<CategoryInfo[]>(DEFAULT_CATEGORIES)
  // Nombre de questions par thème ; null tant qu'il n'est pas connu (ou si la banque ne
  // répond pas) : on ne montre alors que les thèmes cochés.
  const [countsByCategory, setCountsByCategory] = useState<Map<string, number> | null>(null)

  // Constantes
  const MIN_COUNT = 1
  const MAX_COUNT = 50
  const DEFAULT_COUNT = 20

  // Normaliser availableQuestionsCount - toujours un nombre >= 0
  const availableCount: number = (() => {
    if (rawAvailableCount == null || rawAvailableCount === undefined) return 0
    const num = Number(rawAvailableCount)
    if (Number.isNaN(num) || !Number.isFinite(num) || num < 0) return 0
    return Math.floor(num)
  })()

  // Calculer le max disponible : min(50, availableCount), avec minimum 1
  const maxCount: number = (() => {
    if (!Number.isFinite(availableCount) || availableCount < 0) return MIN_COUNT
    if (availableCount === 0) return MIN_COUNT
    const calculated = Math.max(MIN_COUNT, Math.min(MAX_COUNT, availableCount))
    if (Number.isNaN(calculated) || !Number.isFinite(calculated)) return MIN_COUNT
    return calculated
  })()

  // Normaliser questionCount - valeur par défaut si invalide
  const currentCount: number = (() => {
    if (!Number.isFinite(maxCount) || Number.isNaN(maxCount)) return MIN_COUNT

    if (rawQuestionCount == null || rawQuestionCount === undefined || rawQuestionCount === 0) {
      const defaultVal = Math.min(DEFAULT_COUNT, maxCount)
      return Number.isNaN(defaultVal) || !Number.isFinite(defaultVal) ? MIN_COUNT : defaultVal
    }

    const numValue = Number(rawQuestionCount)
    if (!Number.isFinite(numValue) || Number.isNaN(numValue)) {
      const defaultVal = Math.min(DEFAULT_COUNT, maxCount)
      return Number.isNaN(defaultVal) || !Number.isFinite(defaultVal) ? MIN_COUNT : defaultVal
    }

    // Si la valeur est dans la plage valide, l'utiliser
    if (numValue >= MIN_COUNT && numValue <= maxCount) {
      const rounded = Math.round(numValue)
      return Number.isNaN(rounded) || !Number.isFinite(rounded) ? MIN_COUNT : rounded
    }

    // Sinon, utiliser la valeur par défaut
    const defaultVal = Math.min(DEFAULT_COUNT, maxCount)
    return Number.isNaN(defaultVal) || !Number.isFinite(defaultVal) ? MIN_COUNT : defaultVal
  })()

  useEffect(() => {
    let cancelled = false
    const loadThemes = async () => {
      const cats = await loadCategories()
      if (cancelled) return
      setCategoryInfos(cats.length > 0 ? cats : DEFAULT_CATEGORIES)
      // Le résumé public de la banque (F-02) : des nombres par thème, aucune réponse
      const summary = await loadBankSummary()
      // Banque injoignable : les thèmes cochés restent affichés, sans choix possible
      if (summary && !cancelled) setCountsByCategory(new Map(Object.entries(summary.categories)))
    }
    loadThemes()
    return () => {
      cancelled = true
    }
  }, [])

  const getCategoryInfo = (categoryId: string) => {
    return categoryInfos.find((c) => c.id === categoryId) || { emoji: '', name: categoryId }
  }

  // Les thèmes proposés : ceux qui ont des questions, dans l'ordre de la banque, plus un
  // thème coché qui n'en aurait plus (pour pouvoir le décocher).
  const playableIds = countsByCategory
    ? categoryInfos.map((c) => c.id).filter((id) => (countsByCategory.get(id) ?? 0) > 0)
    : []
  const themeIds = [...playableIds, ...selectedCategories.filter((id) => !playableIds.includes(id))]
  const canEditThemes = !!onCategoriesChange && countsByCategory !== null
  const allSelected = playableIds.every((id) => selectedCategories.includes(id))

  const toggleTheme = (id: Category) => {
    if (!onCategoriesChange) return
    soundManager.playClick()
    onCategoriesChange(
      selectedCategories.includes(id)
        ? selectedCategories.filter((c) => c !== id)
        : // Garde l'ordre de la banque, quel que soit l'ordre des clics
          themeIds.filter((c) => c === id || selectedCategories.includes(c))
    )
  }

  const toggleAll = () => {
    if (!onCategoriesChange) return
    soundManager.playClick()
    onCategoriesChange(allSelected ? [] : playableIds)
  }

  const handleQuestionCountChange = (newValue: number) => {
    const val = Math.round(Number(newValue))
    if (!isNaN(val) && isFinite(val) && val >= MIN_COUNT && val <= maxCount) {
      onQuestionCountChange(val)
      soundManager.playClick()
    }
  }

  const safeCount =
    Number.isFinite(currentCount) && !Number.isNaN(currentCount) ? currentCount : MIN_COUNT
  const safeMax = Number.isFinite(maxCount) && !Number.isNaN(maxCount) ? maxCount : MIN_COUNT

  const setRules = (patch: Partial<GameRules>) => {
    if (!rules || !onRulesChange) return
    soundManager.playClick()
    onRulesChange({ ...rules, ...patch })
  }
  // Ce que l'invité lira aussi (A-06) : « 10 extraits · Animes · environ 6 min »
  const gameLine =
    availableCount > 0
      ? describeGame({
          questionCount: safeCount,
          themeNames: usePacks
            ? chosenPacks.map((p) => p.name)
            : selectedCategories.map((id) => getCategoryInfo(id).name),
          timeLimitSeconds: timeLimit,
        })
      : null

  return (
    <section className={`${ds.card} ${styles.panel}`} aria-labelledby="room-config">
      <SectionHeader
        title={<span id="room-config">La partie</span>}
        subtitle={
          usePacks
            ? selectedPackIds.length === 0
              ? 'Choisis les packs de la partie.'
              : availableCount > 0
                ? `${availableCount} extrait${availableCount > 1 ? 's' : ''} dans ${selectedPackIds.length > 1 ? 'ces packs' : 'ce pack'}.`
                : 'Aucun extrait jouable dans ces packs.'
            : availableCount > 0
              ? `${availableCount} question${availableCount > 1 ? 's' : ''} disponible${availableCount > 1 ? 's' : ''} dans ces thèmes.`
              : selectedCategories.length === 0
                ? 'Coche les thèmes de la partie.'
                : 'Aucune question disponible dans ces thèmes.'
        }
      />

      {gameLine && (
        <div className={styles.summary} data-testid="game-summary">
          <p className={styles.summaryLine}>{gameLine}</p>
          {rules && <p className={styles.summaryRule}>{describeRules(rules)}</p>}
        </div>
      )}

      {rules && onRulesChange && (
        <div className={styles.section}>
          <span className={styles.label} id="room-rules-label">
            Règle
          </span>
          <div className={styles.segmented} role="radiogroup" aria-labelledby="room-rules-label">
            {(
              [
                ['speed', 'Rapidité', '3 essais, plus tu trouves vite, plus tu marques'],
                ['classic', 'Classique', 'Une réponse modifiable, 1 point'],
              ] as const
            ).map(([mode, label, hint]) => (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={rules.mode === mode}
                className={`${styles.segment} ${rules.mode === mode ? styles.segmentSelected : ''}`}
                onClick={() => setRules({ mode })}
                title={hint}
              >
                {label}
              </button>
            ))}
          </div>
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={rules.typingHelp}
              onChange={(e) => setRules({ typingHelp: e.target.checked })}
            />
            Aide à la saisie (suggestions dès 3 lettres)
          </label>
          {rules.mode === 'speed' && (
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={rules.hintAtStart}
                onChange={(e) => setRules({ hintAtStart: e.target.checked })}
              />
              Indice dès le début (sinon à mi-chrono, et la réponse vaut 60 points au plus)
            </label>
          )}
        </div>
      )}

      {onTeamsChange && (
        <div className={styles.section}>
          <span className={styles.label} id="room-teams-label">
            Équipes
          </span>
          <div className={styles.segmented} role="radiogroup" aria-labelledby="room-teams-label">
            {TEAM_COUNTS.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={teams === n}
                className={`${styles.segment} ${teams === n ? styles.segmentSelected : ''}`}
                onClick={() => {
                  soundManager.playClick()
                  onTeamsChange(n)
                }}
                data-testid={`teams-${n}`}
              >
                {n === 0 ? 'Chacun pour soi' : `${n} équipes`}
              </button>
            ))}
          </div>
          {teams > 0 && (
            <p className={styles.startNote}>
              Chacun choisit son équipe. Sur chaque extrait, l’équipe marque la meilleure réponse de
              ses membres : être plus nombreux ne donne pas plus de points.
            </p>
          )}
        </div>
      )}

      {onDifficultyChange && (
        <div className={styles.section}>
          <span className={styles.label} id="room-difficulty-label">
            Niveau
          </span>
          <div
            className={styles.segmented}
            role="radiogroup"
            aria-labelledby="room-difficulty-label"
          >
            {DIFFICULTY_CHOICES.map((choice) => (
              <button
                key={choice.id}
                type="button"
                role="radio"
                aria-checked={difficulty === choice.id}
                className={`${styles.segment} ${difficulty === choice.id ? styles.segmentSelected : ''}`}
                onClick={() => {
                  soundManager.playClick()
                  onDifficultyChange(choice.id)
                }}
                title={choice.hint}
              >
                {choice.label}
              </button>
            ))}
          </div>
          {difficulty !== 'mixed' && (
            <p className={styles.startNote}>
              Selon les parties déjà jouées ; les extraits encore jamais joués complètent.
            </p>
          )}
        </div>
      )}

      {onPublicChange && (
        <div className={styles.section}>
          <span className={styles.label} id="room-access-label">
            Qui peut entrer
          </span>
          <div className={styles.segmented} role="radiogroup" aria-labelledby="room-access-label">
            {(
              [
                [false, 'Sur invitation', 'Seuls ceux qui ont le code ou le lien'],
                [true, 'Public', 'Visible sur l’accueil de tous les joueurs'],
              ] as const
            ).map(([open, label, hint]) => (
              <button
                key={label}
                type="button"
                role="radio"
                aria-checked={isPublic === open}
                className={`${styles.segment} ${isPublic === open ? styles.segmentSelected : ''}`}
                onClick={() => {
                  soundManager.playClick()
                  onPublicChange(open)
                }}
                title={hint}
                data-testid={open ? 'room-public' : 'room-private'}
              >
                {label}
              </button>
            ))}
          </div>
          {isPublic && (
            <p className={styles.startNote} data-testid="room-public-note">
              Ton salon apparaît sur l’accueil : n’importe qui peut entrer, {PUBLIC_MAX_PLAYERS}{' '}
              joueurs au plus. Tu peux retirer un joueur à tout moment.
            </p>
          )}
        </div>
      )}

      {onHostPlaysChange && (
        <div className={styles.section}>
          <span className={styles.label} id="room-host-label">
            Toi
          </span>
          <div className={styles.segmented} role="radiogroup" aria-labelledby="room-host-label">
            {(
              [
                [true, 'Je joue', 'Tu cherches comme les autres'],
                [false, 'J’anime', 'Tu vois la réponse, tu mets en pause, tu révèles'],
              ] as const
            ).map(([plays, label, hint]) => (
              <button
                key={label}
                type="button"
                role="radio"
                aria-checked={hostPlays === plays}
                className={`${styles.segment} ${hostPlays === plays ? styles.segmentSelected : ''}`}
                onClick={() => {
                  soundManager.playClick()
                  onHostPlaysChange(plays)
                }}
                title={hint}
                data-testid={plays ? 'host-plays' : 'host-animates'}
              >
                {label}
              </button>
            ))}
          </div>
          {!hostPlays && (
            <p className={styles.startNote}>
              Tu ne marques pas de points : tu vois la réponse et tu pilotes.
            </p>
          )}
        </div>
      )}

      {(canChoosePacks || usePacks) && (
        <div className={styles.section}>
          <span className={styles.label} id="room-source-label">
            Les extraits
          </span>
          <div className={styles.segmented} role="radiogroup" aria-labelledby="room-source-label">
            {(
              [
                ['themes', 'Par thèmes'],
                ['packs', 'Des packs'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={(id === 'packs') === usePacks}
                className={`${styles.segment} ${(id === 'packs') === usePacks ? styles.segmentSelected : ''}`}
                onClick={() => chooseSource(id)}
                disabled={!onPacksChange}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {usePacks ? (
        <div className={styles.section}>
          <span className={styles.label} id="room-packs-label">
            Packs
          </span>
          <div className={styles.chips} role="group" aria-labelledby="room-packs-label">
            {packs
              .filter((p) => p.count > 0 || selectedPackIds.includes(p.id))
              .map((pack) => {
                const selected = selectedPackIds.includes(pack.id)
                return (
                  <button
                    key={pack.id}
                    type="button"
                    className={`${styles.theme} ${selected ? styles.themeSelected : ''}`}
                    aria-pressed={selected}
                    onClick={() => togglePack(pack.id)}
                    disabled={!onPacksChange}
                  >
                    <span className={styles.themeMark} aria-hidden="true">
                      {selected ? <Check size={14} strokeWidth={3} /> : pack.cover.emoji || '♪'}
                    </span>
                    {pack.name}
                    <span className={styles.themeCount}>
                      <span className="iozy-sr-only">, </span>
                      {pack.count}
                      <span className="iozy-sr-only"> extrait{pack.count > 1 ? 's' : ''}</span>
                    </span>
                  </button>
                )
              })}
          </div>
        </div>
      ) : (
        <div className={styles.section}>
          <div className={styles.labelRow}>
            <span className={styles.label} id="room-themes-label">
              Thèmes
            </span>
            {canEditThemes && playableIds.length > 1 && (
              <button type="button" className={styles.linkButton} onClick={toggleAll}>
                {allSelected ? 'Tout décocher' : 'Tout cocher'}
              </button>
            )}
          </div>
          {canEditThemes ? (
            <div className={styles.chips} role="group" aria-labelledby="room-themes-label">
              {themeIds.map((id) => {
                const info = getCategoryInfo(id)
                const selected = selectedCategories.includes(id)
                const count = countsByCategory?.get(id) ?? 0
                return (
                  <button
                    key={id}
                    type="button"
                    className={`${styles.theme} ${selected ? styles.themeSelected : ''}`}
                    aria-pressed={selected}
                    onClick={() => toggleTheme(id)}
                  >
                    <span className={styles.themeMark} aria-hidden="true">
                      {selected ? <Check size={14} strokeWidth={3} /> : info.emoji}
                    </span>
                    {info.name}
                    <span className={styles.themeCount}>
                      <span className="iozy-sr-only">, </span>
                      {count}
                      <span className="iozy-sr-only"> question{count > 1 ? 's' : ''}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          ) : (
            <div className={styles.chips}>
              {selectedCategories.map((category) => {
                const catInfo = getCategoryInfo(category)
                return (
                  <span key={category} className={ds.chip}>
                    <span aria-hidden="true">{catInfo.emoji}</span>
                    {catInfo.name}
                  </span>
                )
              })}
            </div>
          )}
        </div>
      )}

      <div className={styles.section}>
        <label className={styles.label} htmlFor="room-time-limit">
          Chrono par question
        </label>
        <div className={styles.sliderRow}>
          <input
            id="room-time-limit"
            type="range"
            min={TIMING.MIN_TIME_LIMIT}
            max={TIMING.MAX_TIME_LIMIT}
            step={TIMING.TIME_LIMIT_STEP}
            value={timeLimit}
            onChange={(e) => {
              const value = parseInt(e.target.value)
              onTimeLimitChange(value)
              soundManager.playClick()
            }}
            className={styles.slider}
          />
          <output className={styles.sliderValue} htmlFor="room-time-limit">
            {timeLimit} s
          </output>
        </div>
      </div>

      <div className={styles.section}>
        <label className={styles.label} htmlFor="room-question-count">
          Nombre de questions
        </label>
        <div className={styles.sliderRow}>
          <input
            id="room-question-count"
            type="range"
            min={MIN_COUNT}
            max={safeMax}
            value={safeCount}
            onChange={(e) => handleQuestionCountChange(parseInt(e.target.value, 10))}
            disabled={availableCount === 0}
            className={styles.slider}
          />
          <output className={styles.sliderValue} htmlFor="room-question-count">
            {safeCount}
          </output>
        </div>
      </div>

      {startError && (
        <p className={styles.errorMessage} role="status">
          {startError}
        </p>
      )}

      <div className={styles.actions}>
        <button type="button" className={`${ds.btn} ${ds.btnTertiary}`} onClick={onBack}>
          <ArrowLeft size={15} />
          Quitter le salon
        </button>
        <button
          type="button"
          className={`${ds.btn} ${ds.btnPrimary}`}
          onClick={onStartGame}
          disabled={!canStart || isStarting}
        >
          <Play size={16} />
          {isStarting ? 'Démarrage…' : 'Lancer la partie'}
        </button>
      </div>
      {startNote && <p className={styles.startNote}>{startNote}</p>}
    </section>
  )
}
