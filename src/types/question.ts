import { Category } from '@/types/category'

export type MediaType = 'audio' | 'image' | 'video'

export interface Question {
  id?: string // Optionnel : dérivé de mediaUrl si non fourni
  category: Category | Category[] // Support pour une ou plusieurs catégories
  type: MediaType
  mediaUrl: string // URL du média (clé primaire pour les questions YouTube)
  answer: string // La réponse à deviner
  /** Autres réponses acceptées (A-02) : « Attack on Titan » pour « Shingeki no Kyojin » */
  aliases?: string[]
  options?: string[] // Options de réponse (optionnel, non utilisé en mode texte)
  hint?: string // Indice optionnel
  timeLimit?: number // Temps imparti en secondes (par défaut: 5)
  // Point de départ de l'extrait en secondes (entier ≥ 0). Absent : `t=` / `start=` de l'URL
  // YouTube s'il existe, sinon 0. Voir getQuestionStartTime (utils/timecode.ts).
  startTime?: number
  /**
   * Départ aléatoire de la partie en cours, dans [0, 1) : tiré par le serveur (en ligne)
   * ou au lancement (solo), converti en secondes avec la durée du média (pickPlayableStart)
   */
  startFraction?: number
  /** Manche spéciale tirée par le serveur (X-02) : par paliers, à l'image, éclair */
  variant?: 'steps' | 'image' | 'flash' | 'tempo'
  /** « Vitesse folle » : la vitesse de lecture pendant la devinette (0,5 ou 2) */
  rate?: number
  /** « Quatre choix » : les titres proposés par le serveur, à la place du champ */
  choices?: string[]
  /** Durée du média en secondes, relevée par l'éditeur : départ calculable avant la lecture */
  duration?: number
  /** Image fixe (pochette, paroles) : jamais de manche à l'image (X-02) */
  still?: boolean
  /** Validé par un éditeur : plus d'« Erreur possible » (générique de plus de 2 min) */
  checked?: boolean
  /** Niveau sonore mesuré par YouTube (dB, 0 = sa référence) : les extraits trop forts sont baissés */
  loudness?: number
  /** Volume choisi dans l'éditeur (1 à 100 %), à la place de celui déduit de `loudness` */
  volume?: number
  /**
   * Fin de l'extrait en secondes (entier > startTime), choisie dans l'éditeur : les départs
   * sont tirés entre `startTime` et « endTime − chrono ». Absent : jusqu'à la fin du média.
   * Voir getQuestionPlayableEnd (utils/timecode.ts).
   */
  endTime?: number
  /**
   * Version posée par le serveur à chaque écriture (ISO 8601). Renvoyée telle quelle à la
   * modification : si elle a changé entre-temps, le serveur refuse (409, A-09).
   */
  updatedAt?: string
  /** Époque et styles : les sous-thèmes de l'extrait (« Années 80 », « Rock ») */
  tags?: string[]
  /**
   * Champs structurés (artiste, chanson, année…) : { clé: valeur }, `answer` restant
   * le titre. Catalogue et libellés : lib/questionFields.ts. Côté jeu, le serveur ne les envoie
   * pas avant le reveal.
   */
  fields?: Record<string, string>
  /** Clés de `fields` que les joueurs doivent aussi trouver en partie (+1 point chacune) */
  guess?: string[]
  /** Reçu en partie : les champs montrés dès la devinette (type et numéro d'un opening) */
  publicFields?: Record<string, string>
  /** Reçu en partie : combien d'artistes trouver, quand il y en a plusieurs */
  artists?: number
}

/** Un extrait enregistré, et les autres sons de son œuvre qui ont pris ses titres et son indice */
export type SavedQuestion = Question & { siblings?: Question[] }

/** Verdict du serveur sur un champ ; 0.5 : un artiste sur les deux, un demi-point */
export type FieldVerdict = boolean | number

export type QuestionsData = Record<Category, Question[]>
