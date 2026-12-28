import ThemeIcon from '@/components/common/ThemeIcon'
import ds from '@/styles/shared/DesignSystem.module.scss'
import styles from '@/pages/RoomCreatorPage/ui/RoomConfigPanel.module.scss'
import { ArrowLeft, Check, ChevronDown, Play, SlidersHorizontal } from 'lucide-react'
import PlayerAvatar from '@/components/common/PlayerAvatar'
import type { Player } from '@/lib/game/types'
import { VARIANT_ICONS } from '@/lib/game/variantIcons'
import { type Category, type CategoryInfo, DEFAULT_CATEGORIES } from '@/types'
import { loadCategories } from '@/services/categoryService'
import { loadBankSummary } from '@/services/bankService'
import { isSubTheme, parentOf, subThemeLabel, subThemesOf, themeNameOf } from '@/lib/game/subThemes'
import { TIMING } from '@/services/gameService'
import { soundManager } from '@/utils/sounds'
import SectionHeader from '@/components/common/SectionHeader'
import { Fragment, useState, useEffect, type CSSProperties, type ReactNode } from 'react'
import {
  type GameRules,
  ATTEMPT_CHOICES,
  VARIANTS,
  VARIANT_INFO,
  describeGame,
  rulesBrief,
  rulesWithTeams,
} from '@/lib/game/rules'
import { DIFFICULTY_CHOICES, type GameDifficulty } from '@/services/eveningService'
import { TEAM_COUNTS } from '@/lib/game/teams'
import { GAME_FORMATS, describeFormat } from '@/lib/game/formats'
import { radioGroupKeys } from '@/lib/radioGroupKeys'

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
  isStarting?: boolean
  /** Règles de la partie en ligne ; absentes en solo */
  rules?: GameRules
  onRulesChange?: (rules: GameRules) => void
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
  /** Places, l'hôte compris : null = sans limite (12 en public) */
  maxPlayers?: number | null
  onMaxPlayersChange?: (maxPlayers: number | null) => void
  /** Un nouveau joueur peut entrer en pleine partie */
  lateJoin?: boolean
  onLateJoinChange?: (lateJoin: boolean) => void
  /** Joueurs déjà là : leurs têtes près de « Lancer » ; une limite plus basse ne renvoie personne */
  players?: Pick<Player, 'id' | 'name' | 'look'>[]
  /** À droite du titre « La partie » (« Enregistrer ») */
  headerAction?: ReactNode
}

/** Têtes montrées près de « Lancer » ; au-delà, « +N » */
const HEADS_SHOWN = 5

/** Les places proposées dans le salon (le serveur accepte aussi 2 et 10) */
export const MAX_PLAYER_OPTIONS: (number | null)[] = [null, 4, 6, 8, 12, 16, 20]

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
  isStarting = false,
  rules,
  onRulesChange,
  hostPlays = true,
  onHostPlaysChange,
  difficulty = 'mixed',
  onDifficultyChange,
  teams = 0,
  onTeamsChange,
  isPublic = false,
  onPublicChange,
  maxPlayers = null,
  onMaxPlayersChange,
  lateJoin = true,
  onLateJoinChange,
  players = [],
  headerAction,
}: RoomConfigPanelProps) {
  const playerCount = players.length
  const [categoryInfos, setCategoryInfos] = useState<CategoryInfo[]>(DEFAULT_CATEGORIES)
  // Nombre de questions par thème ; null tant qu'il n'est pas connu (ou si la banque ne
  // répond pas) : on ne montre alors que les thèmes cochés.
  const [countsByCategory, setCountsByCategory] = useState<Map<string, number> | null>(null)
  // « Perso » choisi alors que les valeurs tombent sur un format : les curseurs restent
  const [custom, setCustom] = useState(false)
  // « Modifier les règles » : fermé au départ, reste comme l'hôte l'a laissé
  const [moreOpen, setMoreOpen] = useState(false)
  // Le thème dont les sous-thèmes sont dépliés
  const [openTheme, setOpenTheme] = useState<Category | null>(null)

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
    return { name: themeNameOf(categoryId, categoryInfos) }
  }

  // Les thèmes proposés : ceux qui ont des questions, dans l'ordre de la banque, plus un
  // thème coché qui n'en aurait plus (pour pouvoir le décocher).
  const playableIds = countsByCategory
    ? categoryInfos.map((c) => c.id).filter((id) => (countsByCategory.get(id) ?? 0) > 0)
    : []
  const themeIds = [
    ...playableIds,
    ...selectedCategories.filter((id) => !playableIds.includes(id) && !isSubTheme(id)),
  ]
  const canEditThemes = !!onCategoriesChange && countsByCategory !== null
  const allSelected = playableIds.every((id) => selectedCategories.includes(id))

  const toggleTheme = (id: Category) => {
    if (!onCategoriesChange) return
    soundManager.playClick()
    // Cocher ou décocher un thème entier efface ses sous-thèmes
    const others = selectedCategories.filter((c) => !isSubTheme(c) || parentOf(c) !== id)
    onCategoriesChange(
      selectedCategories.includes(id)
        ? others.filter((c) => c !== id)
        : // Garde l'ordre de la banque, quel que soit l'ordre des clics
          [...themeIds.filter((c) => c === id || others.includes(c)), ...others.filter(isSubTheme)]
    )
  }

  // Un sous-thème d'un thème entier coché le remplace : la partie se restreint à lui
  const toggleSubTheme = (sub: Category) => {
    if (!onCategoriesChange) return
    soundManager.playClick()
    const parent = parentOf(sub)
    onCategoriesChange(
      selectedCategories.includes(parent)
        ? [...selectedCategories.filter((c) => c !== parent), sub]
        : selectedCategories.includes(sub)
          ? selectedCategories.filter((c) => c !== sub)
          : [...selectedCategories, sub]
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
    onRulesChange({ ...rules, ...patch })
  }

  const activeRules = rules && rulesWithTeams(rules, teams)
  const survival = activeRules?.survival ?? false

  // Le format se déduit des valeurs : Express, Soirée, Marathon, sinon Perso (UX-1)
  const activeFormat = GAME_FORMATS.find(
    (f) => Math.min(f.questionCount, safeMax) === safeCount && f.timeLimit === timeLimit
  )
  const showSliders = custom || !activeFormat
  const chooseFormat = (id: string) => {
    const format = GAME_FORMATS.find((f) => f.id === id)
    if (!format) {
      setCustom(true)
      return
    }
    setCustom(false)
    onTimeLimitChange(format.timeLimit)
    if (availableCount > 0) onQuestionCountChange(Math.min(format.questionCount, safeMax))
  }

  // Ce que l'invité lira aussi (A-06) : « 10 extraits · Animes · environ 6 min »
  const everyTheme = countsByCategory !== null && playableIds.length > 1 && allSelected
  const gameLine =
    availableCount > 0
      ? describeGame({
          questionCount: safeCount,
          themeNames: everyTheme
            ? ['tous les thèmes']
            : selectedCategories.map((id) => getCategoryInfo(id).name),
          timeLimitSeconds: timeLimit,
          survival,
        })
      : null

  return (
    <section className={`${ds.card} ${styles.panel}`} aria-labelledby="room-config">
      <SectionHeader
        title={<span id="room-config">La partie</span>}
        action={headerAction}
        subtitle={
          availableCount > 0
            ? undefined
            : selectedCategories.length === 0
              ? 'Aucun thème coché'
              : 'Aucun extrait dans ces thèmes'
        }
      />

      {gameLine && (
        <div className={styles.summary} data-testid="game-summary">
          <p className={styles.summaryLine}>{gameLine}</p>
        </div>
      )}

      {/* « Survie » n'a pas de nombre d'extraits : il ne reste que le chrono */}
      {!survival && (
        <Segmented
          id="room-format"
          label="Format"
          grid={4}
          value={showSliders || !activeFormat ? 'perso' : activeFormat.id}
          onChange={chooseFormat}
          options={[
            ...GAME_FORMATS.map((f) => ({
              value: f.id as string,
              label: f.label,
              hint: describeFormat(f, availableCount || undefined),
            })),
            { value: 'perso', label: 'Perso', hint: 'Choisis le chrono et le nombre d’extraits' },
          ]}
        />
      )}

      {(showSliders || survival) && (
        <>
          <div className={styles.section}>
            <label className={styles.label} htmlFor="room-time-limit">
              Chrono par extrait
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

          {!survival && (
            <div className={styles.section}>
              <label className={styles.label} htmlFor="room-question-count">
                Nombre d’extraits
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
          )}
        </>
      )}

      {/* Les thèmes restent à portée : c'est le réglage qu'on touche le plus */}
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
              const partial =
                !selected && selectedCategories.some((c) => isSubTheme(c) && parentOf(c) === id)
              const count = countsByCategory?.get(id) ?? 0
              const subs = subThemesOf(id, countsByCategory)
              return (
                <span key={id} className={styles.themeItem}>
                  <button
                    type="button"
                    className={`${styles.theme} ${selected || partial ? styles.themeSelected : ''} ${subs.length > 0 ? styles.themeWithSubs : ''}`}
                    aria-pressed={partial ? 'mixed' : selected}
                    onClick={() => toggleTheme(id)}
                  >
                    <span
                      className={`${styles.themeMark} ${partial ? styles.themeMarkPartial : ''}`}
                      aria-hidden="true"
                    >
                      {selected ? (
                        <Check size={14} strokeWidth={3} />
                      ) : partial ? (
                        '–'
                      ) : (
                        <ThemeIcon categoryId={id} size={14} colored={false} />
                      )}
                    </span>
                    {info.name}
                    <span className={styles.themeCount}>
                      <span className="iozy-sr-only">, </span>
                      {count}
                      <span className="iozy-sr-only"> extrait{count > 1 ? 's' : ''}</span>
                    </span>
                  </button>
                  {subs.length > 0 && (
                    <button
                      type="button"
                      className={`${styles.theme} ${styles.subToggle} ${openTheme === id ? styles.themeSelected : ''}`}
                      aria-expanded={openTheme === id}
                      aria-controls="room-subthemes"
                      aria-label={`Sous-thèmes : ${info.name}`}
                      onClick={() => setOpenTheme(openTheme === id ? null : id)}
                    >
                      <ChevronDown
                        size={16}
                        className={openTheme === id ? styles.subChevronOpen : undefined}
                        aria-hidden="true"
                      />
                    </button>
                  )}
                </span>
              )
            })}
          </div>
        ) : null}
        {canEditThemes && openTheme && subThemesOf(openTheme, countsByCategory).length > 0 ? (
          <div
            id="room-subthemes"
            className={`${styles.chips} ${styles.subThemes}`}
            role="group"
            aria-label={`Sous-thèmes : ${getCategoryInfo(openTheme).name}`}
            data-testid="room-subthemes"
          >
            {subThemesOf(openTheme, countsByCategory).map((sub) => {
              const selected =
                selectedCategories.includes(sub) || selectedCategories.includes(openTheme)
              const count = countsByCategory?.get(sub) ?? 0
              return (
                <button
                  key={sub}
                  type="button"
                  className={`${styles.theme} ${styles.subTheme} ${selected ? styles.themeSelected : ''}`}
                  aria-pressed={selected}
                  onClick={() => toggleSubTheme(sub)}
                >
                  {selected && <Check size={14} strokeWidth={3} aria-hidden="true" />}
                  {subThemeLabel(sub)}
                  <span className={styles.themeCount}>
                    <span className="iozy-sr-only">, </span>
                    {count}
                    <span className="iozy-sr-only"> extrait{count > 1 ? 's' : ''}</span>
                  </span>
                </button>
              )
            })}
          </div>
        ) : !canEditThemes ? (
          <div className={styles.chips}>
            {selectedCategories.map((category) => {
              const catInfo = getCategoryInfo(category)
              return (
                <span key={category} className={ds.chip}>
                  <ThemeIcon categoryId={category} />
                  {catInfo.name}
                </span>
              )
            })}
          </div>
        ) : null}
      </div>

      <button
        type="button"
        className={styles.moreToggle}
        aria-expanded={moreOpen}
        aria-controls="room-more"
        onClick={() => setMoreOpen((open) => !open)}
      >
        <SlidersHorizontal size={16} aria-hidden="true" className={styles.moreIcon} />
        Règles
        {activeRules && (
          <span className={styles.moreValue} data-testid="rules-brief">
            {/* Une règle ne se coupe jamais en deux (« mi-chrono ») : la ligne passe entre deux */}
            {rulesBrief(activeRules)
              .split(', ')
              .map((rule, i) => (
                <Fragment key={rule}>
                  {i > 0 && ', '}
                  <span className={styles.rule}>{rule}</span>
                </Fragment>
              ))}
          </span>
        )}
        <ChevronDown size={16} aria-hidden="true" className={styles.moreChevron} />
      </button>

      {moreOpen && (
        <div id="room-more" className={styles.more}>
          {(onDifficultyChange || onTeamsChange) && (
            <Group id="room-group-game" title="Partie">
              {onDifficultyChange && (
                <Segmented
                  id="room-difficulty"
                  label="Niveau"
                  value={difficulty}
                  onChange={onDifficultyChange}
                  options={DIFFICULTY_CHOICES.map((c) => ({
                    value: c.id,
                    label: c.label,
                    hint: c.hint,
                  }))}
                />
              )}
              {onTeamsChange && (
                <Segmented
                  id="room-teams"
                  label="Équipes"
                  grid={2}
                  value={teams}
                  onChange={onTeamsChange}
                  options={TEAM_COUNTS.map((n) => ({
                    value: n as number,
                    label: n === 0 ? 'Chacun pour soi' : `${n} équipes`,
                    testId: `teams-${n}`,
                  }))}
                />
              )}
            </Group>
          )}

          {rules && onRulesChange && (
            <Group id="room-group-rules" title="Règles">
              {/* Une équipe n'a pas de vies */}
              {teams === 0 && (
                <Segmented
                  id="room-survival"
                  label="Survie"
                  value={rules.survival}
                  onChange={(survival) => setRules({ survival })}
                  options={[
                    { value: false, label: 'Non', testId: 'survival-off' },
                    {
                      value: true,
                      label: 'Trois vies',
                      hint: 'Le dernier debout gagne',
                      testId: 'survival-on',
                    },
                  ]}
                />
              )}
              <Segmented
                id="room-rules"
                label="Règle"
                value={rules.mode}
                onChange={(mode) => setRules({ mode })}
                options={[
                  {
                    value: 'classic' as const,
                    label: 'Classique',
                    hint: `${rules.choices ? 'Un seul essai' : 'Une réponse modifiable'}${survival ? '' : ', 1 point'}`,
                  },
                  {
                    value: 'speed' as const,
                    label: 'Rapidité',
                    hint: survival
                      ? 'Réponse jugée tout de suite'
                      : `${rules.choices ? 'Un seul essai' : '3 essais'}, plus tu trouves vite, plus tu marques`,
                  },
                ]}
              />
              <Segmented
                id="room-choices"
                label="Réponse"
                small
                value={rules.choices}
                onChange={(choices) => setRules({ choices })}
                options={[
                  { value: false, label: 'Écrire', testId: 'choices-off' },
                  { value: true, label: 'Choisir parmi quatre', testId: 'choices-on' },
                ]}
              />
              {rules.mode === 'speed' && !rules.choices && (
                <Segmented
                  id="room-attempts"
                  label="Essais par extrait"
                  small
                  value={rules.attempts}
                  onChange={(attempts) => setRules({ attempts })}
                  options={ATTEMPT_CHOICES.map((n) => ({
                    value: n,
                    label: n === 1 ? '1 seul' : String(n),
                    testId: `attempts-${n}`,
                  }))}
                />
              )}
              <>
                <Segmented
                  id="room-specials"
                  label="Manches spéciales"
                  small
                  value={rules.specials}
                  onChange={(specials) => setRules({ specials })}
                  options={[
                    { value: 'never' as const, label: 'Jamais', testId: 'specials-never' },
                    {
                      value: 'sometimes' as const,
                      label: 'Parfois',
                      hint: 'Une manche sur quatre environ',
                      testId: 'specials-sometimes',
                    },
                    {
                      value: 'often' as const,
                      label: 'Souvent',
                      hint: 'Une manche sur deux environ',
                      testId: 'specials-often',
                    },
                  ]}
                />
                {rules.specials !== 'never' && (
                  <div className={styles.chips} role="group" aria-label="Manches spéciales tirées">
                    {VARIANTS.map((variant) => {
                      const selected = rules.variants.includes(variant)
                      const Icon = VARIANT_ICONS[variant]
                      return (
                        <button
                          key={variant}
                          type="button"
                          className={`${styles.theme} ${selected ? styles.themeSelected : ''}`}
                          aria-pressed={selected}
                          title={VARIANT_INFO[variant].rule}
                          data-testid={`variant-${variant}`}
                          onClick={() => {
                            soundManager.playClick()
                            setRules({
                              variants: selected
                                ? rules.variants.filter((v) => v !== variant)
                                : VARIANTS.filter(
                                    (v) => v === variant || rules.variants.includes(v)
                                  ),
                            })
                          }}
                        >
                          <span className={styles.themeMark} aria-hidden="true">
                            {selected ? (
                              <Check size={14} strokeWidth={3} />
                            ) : (
                              <Icon size={14} strokeWidth={2.5} />
                            )}
                          </span>
                          {VARIANT_INFO[variant].name}
                        </button>
                      )
                    })}
                  </div>
                )}
              </>
              <Segmented
                id="room-hints"
                label="Indice"
                small
                value={!rules.hints ? 'never' : rules.hintAtStart ? 'start' : 'half'}
                onChange={(hint) =>
                  setRules(
                    hint === 'never'
                      ? { hints: false }
                      : { hints: true, hintAtStart: hint === 'start' }
                  )
                }
                options={[
                  { value: 'start' as const, label: 'Dès le début', testId: 'hints-start' },
                  { value: 'half' as const, label: 'À mi-chrono', testId: 'hints-half' },
                  { value: 'never' as const, label: 'Jamais', testId: 'hints-never' },
                ]}
              />
              <label className={styles.toggle}>
                <input
                  type="checkbox"
                  checked={rules.lastPicks}
                  onChange={(e) => {
                    soundManager.playClick()
                    setRules({ lastPicks: e.target.checked })
                  }}
                  data-testid="room-last-picks"
                />
                Le dernier choisit le thème, tous les trois extraits
              </label>
              {!rules.choices && (
                <label className={styles.toggle}>
                  <input
                    type="checkbox"
                    checked={rules.typingHelp}
                    onChange={(e) => {
                      soundManager.playClick()
                      setRules({ typingHelp: e.target.checked })
                    }}
                  />
                  Aide à la saisie
                </label>
              )}
            </Group>
          )}

          {onPublicChange && (
            <Group id="room-group-room" title="Salon">
              <Segmented
                id="room-access"
                label="Qui peut entrer"
                value={isPublic}
                onChange={onPublicChange}
                options={[
                  {
                    value: false,
                    label: 'Sur invitation',
                    hint: 'Seuls ceux qui ont le code ou le lien',
                    testId: 'room-private',
                  },
                  {
                    value: true,
                    label: 'Public',
                    hint: 'Visible sur l’accueil de tous les joueurs',
                    testId: 'room-public',
                  },
                ]}
              />
              {onMaxPlayersChange && (
                <div className={styles.subRow}>
                  <label className={styles.subLabel} htmlFor="room-places">
                    Places, toi compris
                  </label>
                  <select
                    id="room-places"
                    className={`${ds.input} ${styles.select}`}
                    value={maxPlayers ?? ''}
                    onChange={(e) => {
                      soundManager.playClick()
                      onMaxPlayersChange(e.target.value === '' ? null : Number(e.target.value))
                    }}
                    data-testid="room-places"
                  >
                    {MAX_PLAYER_OPTIONS.map((n) => (
                      <option key={n ?? 'libre'} value={n ?? ''}>
                        {n === null
                          ? isPublic
                            ? `Auto (${PUBLIC_MAX_PLAYERS})`
                            : 'Sans limite'
                          : `${n} joueurs`}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {maxPlayers !== null && playerCount > maxPlayers && (
                <p className={styles.help} data-testid="room-places-note">
                  Complet : {playerCount} joueurs déjà là
                </p>
              )}
              {onLateJoinChange && (
                <label className={styles.toggle}>
                  <input
                    type="checkbox"
                    checked={lateJoin}
                    onChange={(e) => {
                      soundManager.playClick()
                      onLateJoinChange(e.target.checked)
                    }}
                    data-testid="room-late-join"
                  />
                  Accepter les arrivées en pleine partie
                </label>
              )}
            </Group>
          )}

          {onHostPlaysChange && (
            <Group id="room-group-host" title="Toi">
              <Segmented
                id="room-host"
                label="Pendant la partie"
                value={hostPlays}
                onChange={onHostPlaysChange}
                options={[
                  {
                    value: true,
                    label: 'Je joue',
                    testId: 'host-plays',
                  },
                  {
                    value: false,
                    label: 'J’anime',
                    testId: 'host-animates',
                  },
                ]}
              />
            </Group>
          )}
        </div>
      )}

      {startError && (
        <p className={styles.errorMessage} role="status">
          {startError}
        </p>
      )}

      {/* Toujours à l'écran : collée en bas du panneau, au-dessus de la barre au pouce en mobile */}
      <div className={`iozy-verre iozy-verre--fort ${styles.actions}`}>
        <span
          className={styles.heads}
          role="img"
          aria-label={`${playerCount} joueur${playerCount > 1 ? 's' : ''}`}
        >
          {players.slice(0, HEADS_SHOWN).map((p) => (
            <PlayerAvatar key={p.id} className={styles.head} look={p.look} />
          ))}
          {playerCount > HEADS_SHOWN && (
            <span className={styles.headsMore}>+{playerCount - HEADS_SHOWN}</span>
          )}
        </span>
        <button
          type="button"
          className={`${ds.btn} ${ds.btnPrimary}`}
          onClick={onStartGame}
          disabled={!canStart || isStarting}
        >
          <Play size={16} aria-hidden="true" />
          {isStarting ? 'Démarrage…' : 'Lancer la partie'}
        </button>
      </div>
      <button
        type="button"
        className={`${ds.btn} ${ds.btnTertiary} ${styles.leave}`}
        onClick={onBack}
      >
        <ArrowLeft size={15} aria-hidden="true" />
        Quitter le salon
      </button>
    </section>
  )
}

/** Un groupe titré de « Modifier les règles » */
function Group({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <div className={styles.group} role="group" aria-labelledby={id}>
      <h3 id={id} className={styles.groupTitle}>
        {title}
      </h3>
      {children}
    </div>
  )
}

interface SegmentOption<T> {
  value: T
  label: string
  hint?: string
  testId?: string
}

/** Un choix unique au modèle « radio » d'ARIA : un arrêt de tabulation, les flèches pour choisir */
function Segmented<T extends string | number | boolean>({
  id,
  label,
  options,
  value,
  onChange,
  small = false,
  grid,
  note = null,
}: {
  id: string
  label: string
  options: SegmentOption<T>[]
  value: T
  onChange: (value: T) => void
  small?: boolean
  /** Colonnes d'une grille au lieu d'une ligne qui se replie mal en mobile */
  grid?: number
  note?: string | null
}) {
  const anyChecked = options.some((o) => o.value === value)
  return (
    <div className={styles.section}>
      <span className={styles.label} id={`${id}-label`}>
        {label}
      </span>
      <div
        className={`${styles.segmented} ${small ? styles.segmentedSmall : ''} ${grid ? styles.segmentedGrid : ''}`}
        style={grid ? ({ '--cols': grid } as CSSProperties) : undefined}
        role="radiogroup"
        aria-labelledby={`${id}-label`}
        onKeyDown={radioGroupKeys}
      >
        {options.map((option, i) => {
          const checked = option.value === value
          return (
            <button
              key={String(option.value)}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked || (!anyChecked && i === 0) ? 0 : -1}
              className={`${styles.segment} ${checked ? styles.segmentSelected : ''}`}
              onClick={() => {
                if (checked) return
                soundManager.playClick()
                onChange(option.value)
              }}
              title={option.hint}
              data-testid={option.testId}
            >
              {option.label}
            </button>
          )
        })}
      </div>
      {note && <p className={styles.help}>{note}</p>}
    </div>
  )
}
