import ThemeIcon from '@/components/common/ThemeIcon'
import ds from '@/styles/shared/DesignSystem.module.scss'
import styles from '@/pages/RoomCreatorPage/ui/RoomConfigPanel.module.scss'
import { Check, ChevronDown, Minus, Play, SlidersHorizontal } from 'lucide-react'
import { ModeSymbol } from '@/components/common/LobbyStage'
import LobbyBar from '@/components/common/LobbyBar'
import { GAME_MODES, isSongTheme, modeOf, withMode } from '@/lib/game/modes'
import { stageOf } from '@/lib/avatar/player'
import { VARIANT_ICONS } from '@/lib/game/variantIcons'
import { type Category, type CategoryInfo, DEFAULT_CATEGORIES } from '@/types'
import { loadCategories } from '@/services/categoryService'
import { loadBankSummary } from '@/services/bankService'
import { isSubTheme, parentOf, subThemeLabel, subThemesOf, themeNameOf } from '@/lib/game/subThemes'
import { universesOf, type Universe } from '@/lib/game/universes'
import { TIMING } from '@/services/gameService'
import { soundManager } from '@/utils/sounds'
import { settingsService } from '@/services/settingsService'
import { useState, useEffect, useCallback, type CSSProperties, type ReactNode } from 'react'
import {
  type GameRules,
  ATTEMPT_CHOICES,
  DEFAULT_RULES,
  VARIANTS,
  VARIANT_INFO,
  estimateMinutes,
  rulesBrief,
  rulesWithTeams,
} from '@/lib/game/rules'
import { DIFFICULTY_CHOICES, type GameDifficulty } from '@/services/eveningService'
import { TEAM_COUNTS } from '@/lib/game/teams'
import { GAME_FORMATS } from '@/lib/game/formats'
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
  /** Joueurs déjà là : une limite de places plus basse ne renvoie personne */
  playerCount?: number
  /** À la fin des réglages : « Enregistrer » */
  save?: ReactNode
  /** Le chat replié, au bout de la barre du bas */
  chat?: ReactNode
}

/** Les places proposées dans le salon (le serveur accepte aussi 2 et 10) */
export const MAX_PLAYER_OPTIONS: (number | null)[] = [null, 4, 6, 8, 12, 16, 20]

/** Les sous-thèmes montrés dans la carte d'un univers d'un seul thème ; les autres se déplient */
const INLINE_SUBS = 4
/** Et sur une carte étroite (RoomConfigPanel.module.scss) */
const INLINE_SUBS_NARROW = 2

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
  playerCount = 0,
  save,
  chat,
}: RoomConfigPanelProps) {
  const [categoryInfos, setCategoryInfos] = useState<CategoryInfo[]>(DEFAULT_CATEGORIES)
  // Nombre de questions par thème ; null tant qu'il n'est pas connu (ou si la banque ne
  // répond pas) : on ne montre alors que les thèmes cochés.
  const [countsByCategory, setCountsByCategory] = useState<Map<string, number> | null>(null)
  // « Perso » choisi alors que les valeurs tombent sur un format : les curseurs restent
  const [custom, setCustom] = useState(false)
  // « Modifier les règles » : fermé au départ, reste comme l'hôte l'a laissé
  const [moreOpen, setMoreOpen] = useState(false)
  // L'univers dont les sous-thèmes sont dépliés
  const [openUniverse, setOpenUniverse] = useState<string | null>(null)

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
  const withQuestions = countsByCategory
    ? categoryInfos.map((c) => c.id).filter((id) => (countsByCategory.get(id) ?? 0) > 0)
    : []
  const playableIds = rules?.artists ? withQuestions.filter(isSongTheme) : withQuestions
  const themeIds = [
    ...playableIds,
    ...selectedCategories.filter((id) => !playableIds.includes(id) && !isSubTheme(id)),
  ]
  const canEditThemes = !!onCategoriesChange && countsByCategory !== null
  const allSelected = playableIds.every((id) => selectedCategories.includes(id))

  /** Coché en entier, ou par un de ses sous-thèmes */
  const isChosen = (id: Category) =>
    selectedCategories.some((c) => c === id || (isSubTheme(c) && parentOf(c) === id))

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

  /** L'univers entier : le cocher complète ses thèmes, le décocher les retire tous */
  const toggleUniverse = ({ categories }: Universe) => {
    if (!onCategoriesChange) return
    soundManager.playClick()
    const others = selectedCategories.filter((c) => !categories.includes(parentOf(c)))
    onCategoriesChange(
      categories.every((id) => selectedCategories.includes(id))
        ? others
        : [
            ...themeIds.filter((id) => categories.includes(id) || others.includes(id)),
            ...others.filter(isSubTheme),
          ]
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
  const mode = activeRules ? modeOf(activeRules) : GAME_MODES[0]
  // Les réglages s'ouvrent sous la scène : les amener à l'écran
  const showMore = useCallback((node: HTMLDivElement | null) => {
    node?.scrollIntoView?.({ block: 'nearest' })
  }, [])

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
    settingsService.updateSetting('gameFormat', format.id)
    onTimeLimitChange(format.timeLimit)
    if (availableCount > 0) onQuestionCountChange(Math.min(format.questionCount, safeMax))
  }

  const universes = universesOf(themeIds, categoryInfos)
  const opened = universes.find((u) => u.id === openUniverse)

  /** Un sous-thème à cocher, dans sa carte ou déplié */
  const subChip = (sub: Category) => {
    const count = countsByCategory?.get(sub) ?? 0
    return (
      <button
        key={sub}
        type="button"
        className={styles.chip}
        aria-pressed={
          selectedCategories.includes(sub) || selectedCategories.includes(parentOf(sub))
        }
        onClick={() => toggleSubTheme(sub)}
      >
        {subThemeLabel(sub)}
        <span className="iozy-sr-only">
          , {count} extrait{count > 1 ? 's' : ''}
        </span>
      </button>
    )
  }

  /** Ce que l'hôte a changé dans « Plus de réglages », à lire sans l'ouvrir */
  const changed = [
    teams > 0 && `${teams} équipes`,
    difficulty !== 'mixed' && DIFFICULTY_CHOICES.find((c) => c.id === difficulty)?.label,
    activeRules &&
      rulesBrief(activeRules) !== rulesBrief(withMode(DEFAULT_RULES, mode.id)) &&
      rulesBrief(activeRules),
    isPublic && 'Salon public',
    !hostPlays && 'J’anime',
  ].filter(Boolean)

  const formatMeta = (count: number, seconds: number) => {
    const n = availableCount > 0 ? Math.min(count, safeMax) : count
    return [`${n} extrait${n > 1 ? 's' : ''}`, `${estimateMinutes(n, seconds)} min`]
  }

  return (
    <>
      {rules && onRulesChange && (
        <section className={`${styles.block} ${styles.modes}`} aria-labelledby="room-mode-label">
          <h2 className={styles.blockTitle} id="room-mode-label">
            Jeu
          </h2>
          <div
            className={styles.film}
            role="radiogroup"
            aria-labelledby="room-mode-label"
            onKeyDown={radioGroupKeys}
          >
            {/* Une équipe n'a pas de vies : « Survie » se joue chacun pour soi */}
            {GAME_MODES.filter((m) => m.id !== 'survival' || teams === 0).map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={m.id === mode.id}
                tabIndex={m.id === mode.id ? 0 : -1}
                className={styles.mode}
                data-theme="dark"
                data-testid={`mode-${m.id}`}
                onClick={() => {
                  if (m.id === mode.id) return
                  soundManager.playClick()
                  onRulesChange(withMode(rules, m.id))
                  // Aucune chanson cochée : toutes, plutôt qu'une partie vide
                  if (m.id === 'artists' && !selectedCategories.some(isSongTheme)) {
                    onCategoriesChange?.([
                      ...selectedCategories,
                      ...withQuestions.filter(isSongTheme),
                    ])
                  }
                }}
              >
                <img className={styles.modeDecor} src={stageOf(m.decor)} alt="" />
                <img
                  className={styles.modeChibi}
                  data-mode={m.id}
                  src={`${import.meta.env.BASE_URL}avatars/${m.chibi.avatar}/${m.chibi.outfit}/neutral.webp`}
                  alt=""
                />
                <span className={styles.modeSymbol}>
                  <ModeSymbol id={m.id} size={15} />
                </span>
                <span className={styles.modeName}>{m.name}</span>
                <span className={styles.modeRule}>{m.rule}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className={`${styles.block} ${styles.themes}`} aria-labelledby="room-themes-label">
        <div className={styles.labelRow}>
          <h2 className={styles.blockTitle} id="room-themes-label">
            Thèmes
          </h2>
          {canEditThemes && (
            <span className={styles.themesCount}>
              {themeIds.filter(isChosen).length} sur {themeIds.length}
            </span>
          )}
          {canEditThemes && playableIds.length > 1 && (
            <button type="button" className={styles.linkButton} onClick={toggleAll}>
              {allSelected ? 'Tout décocher' : 'Tout cocher'}
            </button>
          )}
        </div>
        {canEditThemes ? (
          <div className={styles.universes} role="group" aria-labelledby="room-themes-label">
            {universes.map((u) => {
              const all = u.categories.every((id) => selectedCategories.includes(id))
              const some = !all && u.categories.some(isChosen)
              const single = u.categories.length === 1
              const subs = u.categories.flatMap((id) => subThemesOf(id, countsByCategory))
              const isOpen = u.id === openUniverse
              return (
                <div key={u.id} className={styles.universe} data-on={all || some}>
                  <button
                    type="button"
                    className={styles.universeHead}
                    style={{ '--tone': u.tone } as CSSProperties}
                    role="checkbox"
                    aria-checked={some ? 'mixed' : all}
                    onClick={() => toggleUniverse(u)}
                  >
                    <u.Icon size={20} aria-hidden="true" />
                    <span>{u.name}</span>
                    <i className={styles.box} aria-hidden="true">
                      {all && <Check size={15} strokeWidth={3} />}
                      {some && <Minus size={15} strokeWidth={3} />}
                    </i>
                  </button>
                  <div className={styles.chips} data-single={single || undefined}>
                    {single
                      ? subs.slice(0, INLINE_SUBS).map(subChip)
                      : u.categories.map((id) => {
                          const selected = selectedCategories.includes(id)
                          const count = countsByCategory?.get(id) ?? 0
                          return (
                            <button
                              key={id}
                              type="button"
                              className={styles.chip}
                              aria-pressed={selected || (isChosen(id) ? 'mixed' : false)}
                              onClick={() => toggleTheme(id)}
                            >
                              {shortName(getCategoryInfo(id).name, u.name)}
                              <span className="iozy-sr-only">
                                , {count} extrait{count > 1 ? 's' : ''}
                              </span>
                            </button>
                          )
                        })}
                    {subs.length > (single ? INLINE_SUBS_NARROW : 0) && (
                      <button
                        type="button"
                        className={`${styles.chip} ${styles.subToggle}`}
                        aria-expanded={isOpen}
                        aria-controls={isOpen ? 'room-subthemes' : undefined}
                        aria-label={`Sous-thèmes : ${u.name}`}
                        title="Sous-thèmes"
                        onClick={() => setOpenUniverse(isOpen ? null : u.id)}
                      >
                        <ChevronDown size={16} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className={styles.chips}>
            {selectedCategories.map((category) => (
              <span key={category} className={ds.chip}>
                <ThemeIcon categoryId={category} />
                {getCategoryInfo(category).name}
              </span>
            ))}
          </div>
        )}
        {canEditThemes && opened && (
          <div id="room-subthemes" className={styles.subThemes} data-testid="room-subthemes">
            {opened.categories.map((id) => {
              const subs = subThemesOf(id, countsByCategory)
              const { name } = getCategoryInfo(id)
              return (
                subs.length > 0 && (
                  <div
                    key={id}
                    className={styles.chips}
                    role="group"
                    aria-label={`Sous-thèmes : ${name}`}
                  >
                    <b>{name}</b>
                    {subs.map(subChip)}
                  </div>
                )
              )
            })}
          </div>
        )}
      </section>

      {moreOpen && (
        <div id="room-more" ref={showMore} className={`${ds.card} ${styles.more}`}>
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
                onChange={(choices) => setRules({ choices, artists: false })}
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
          {save}
        </div>
      )}

      <LobbyBar
        chat={chat}
        note={startError}
        action={
          <button
            type="button"
            className={`${ds.btn} ${ds.btnPrimary}`}
            onClick={onStartGame}
            disabled={!canStart || isStarting}
          >
            <Play size={20} fill="currentColor" aria-hidden="true" />
            {isStarting ? 'Démarrage…' : 'Lancer la partie'}
          </button>
        }
      >
        {/* « Survie » n'a pas de nombre d'extraits : il ne reste que le chrono */}
        {!survival && (
          <Segmented
            id="room-format"
            label="Durée"
            labelHidden
            value={showSliders || !activeFormat ? 'perso' : activeFormat.id}
            onChange={chooseFormat}
            options={[
              ...GAME_FORMATS.map((f) => ({
                value: f.id as string,
                label: f.label,
                meta: formatMeta(f.questionCount, f.timeLimit),
              })),
              {
                value: 'perso',
                label: 'Perso',
                meta: showSliders ? formatMeta(safeCount, timeLimit) : undefined,
              },
            ]}
          />
        )}
        {(showSliders || survival) && (
          <div className={styles.sliders}>
            <Slider
              id="room-time-limit"
              label={survival ? 'Par extrait' : 'Chrono'}
              name="Chrono par extrait"
              min={TIMING.MIN_TIME_LIMIT}
              max={TIMING.MAX_TIME_LIMIT}
              step={TIMING.TIME_LIMIT_STEP}
              value={timeLimit}
              shown={`${timeLimit} s`}
              onChange={(value) => {
                onTimeLimitChange(value)
                soundManager.playClick()
              }}
            />
            {!survival && (
              <Slider
                id="room-question-count"
                label="Extraits"
                name="Nombre d’extraits"
                min={MIN_COUNT}
                max={safeMax}
                value={safeCount}
                shown={String(safeCount)}
                disabled={availableCount === 0}
                onChange={handleQuestionCountChange}
              />
            )}
          </div>
        )}
        <button
          type="button"
          className={styles.moreToggle}
          aria-label="Plus de réglages"
          aria-expanded={moreOpen}
          aria-controls={moreOpen ? 'room-more' : undefined}
          aria-describedby={changed.length > 0 ? 'room-more-brief' : undefined}
          onClick={() => setMoreOpen((open) => !open)}
        >
          <SlidersHorizontal size={20} aria-hidden="true" />
          <span className={styles.moreText}>
            <strong>Plus de réglages</strong>
            {changed.length > 0 && (
              <small id="room-more-brief" data-testid="rules-brief">
                {changed.join(' · ')}
              </small>
            )}
          </span>
        </button>
      </LobbyBar>
    </>
  )
}

/** « Animes openings » sous « Animes » : « Openings » */
function shortName(name: string, universe: string) {
  const short = name.startsWith(`${universe} `) ? name.slice(universe.length + 1) : name
  return short.charAt(0).toUpperCase() + short.slice(1)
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

/** Un curseur de la scène : son nom et sa valeur sur une ligne, la piste dessous */
function Slider({
  id,
  label,
  name,
  shown,
  onChange,
  ...input
}: {
  id: string
  label: string
  /** Le nom lu, plus précis que l'étiquette */
  name: string
  shown: string
  value: number
  min: number
  max: number
  step?: number
  disabled?: boolean
  onChange: (value: number) => void
}) {
  return (
    <div className={styles.slider}>
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{shown}</output>
      <input
        id={id}
        type="range"
        aria-label={name}
        {...input}
        onChange={(e) => onChange(parseInt(e.target.value, 10))}
      />
    </div>
  )
}

interface SegmentOption<T> {
  value: T
  label: string
  hint?: string
  /** Sous le nom, une ligne par élément */
  meta?: string[]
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
  labelHidden = false,
}: {
  id: string
  label: string
  options: SegmentOption<T>[]
  value: T
  onChange: (value: T) => void
  small?: boolean
  /** Colonnes d'une grille au lieu d'une ligne qui se replie mal en mobile */
  grid?: number
  /** Le titre de la section le dit déjà : son nom reste lu, pas écrit */
  labelHidden?: boolean
}) {
  const anyChecked = options.some((o) => o.value === value)
  return (
    <div className={styles.section}>
      <span className={labelHidden ? 'iozy-sr-only' : styles.label} id={`${id}-label`}>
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
              {option.meta?.map((line) => (
                <small key={line}> {line}</small>
              ))}
            </button>
          )
        })}
      </div>
    </div>
  )
}
