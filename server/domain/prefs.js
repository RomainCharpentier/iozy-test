/**
 * Préférences de jeu d'un compte : ses thèmes préférés et ses types de partie enregistrés
 * (un salon tout réglé qu'il relance depuis l'accueil). Le client les envoie entiers ; tout ce
 * qui sort des bornes du salon est écarté ici, jamais stocké tel quel.
 */
import { normalizeRules, CLASSIC_RULES } from './round.js';
import { isValidDifficulty } from './difficulty.js';
import { isValidMaxPlayers } from './room.js';
import { isValidTeamCount } from './teams.js';
import { normalizeTimeLimit, LIMITS } from '../handlers/validation.js';

export const FAVORITE_THEMES_MAX = 30;
export const GAME_TYPES_MAX = 12;
export const GAME_TYPE_NAME_MAX = 30;
const CATEGORY_MAX_LENGTH = 60;
const ID_RE = /^[a-z0-9-]{1,40}$/;

export const EMPTY_PREFS = Object.freeze({ favoriteThemes: [], gameTypes: [] });

/** Un id de thème ou de sous-thème (« chansons », « chansons:Années 80 ») : texte court, sans contrôle */
function isCategoryId(value) {
  return typeof value === 'string'
    && value.trim() === value
    && value.length > 0
    && value.length <= CATEGORY_MAX_LENGTH
    && !/[\u0000-\u001f\u007f]/.test(value);
}

const uniqueCategories = (list, max) =>
  Array.isArray(list) ? [...new Set(list.filter(isCategoryId))].slice(0, max) : [];

/** Un type de partie, ou null s'il n'a ni nom ni thème */
function normalizeGameType(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const name = typeof input.name === 'string' ? input.name.trim().replace(/\s+/g, ' ').slice(0, GAME_TYPE_NAME_MAX) : '';
  const categories = uniqueCategories(input.categories, LIMITS.CATEGORIES_MAX);
  if (!name || categories.length === 0 || typeof input.id !== 'string' || !ID_RE.test(input.id)) return null;
  const rules = input.rules == null ? null : normalizeRules(input.rules, CLASSIC_RULES);
  const count = Number.isInteger(input.questionCount) ? input.questionCount : null;
  return {
    id: input.id,
    name,
    categories,
    questionCount: count !== null && count >= 1 && count <= 100 ? count : 10,
    timeLimit: normalizeTimeLimit(input.timeLimit),
    ...(rules ? { rules } : {}),
    ...(isValidTeamCount(input.teams) ? { teams: input.teams } : {}),
    ...(typeof input.hostPlays === 'boolean' ? { hostPlays: input.hostPlays } : {}),
    ...(isValidDifficulty(input.difficulty) ? { difficulty: input.difficulty } : {}),
    ...(typeof input.isPublic === 'boolean' ? { isPublic: input.isPublic } : {}),
    ...(input.maxPlayers !== undefined && isValidMaxPlayers(input.maxPlayers) ? { maxPlayers: input.maxPlayers } : {}),
    ...(typeof input.lateJoin === 'boolean' ? { lateJoin: input.lateJoin } : {}),
  };
}

/** Les préférences propres : listes bornées, doublons et entrées invalides écartés */
export function normalizePrefs(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { ...EMPTY_PREFS };
  const seen = new Set();
  const gameTypes = (Array.isArray(input.gameTypes) ? input.gameTypes : [])
    .map(normalizeGameType)
    .filter(type => type && !seen.has(type.id) && seen.add(type.id))
    .slice(0, GAME_TYPES_MAX);
  return { favoriteThemes: uniqueCategories(input.favoriteThemes, FAVORITE_THEMES_MAX), gameTypes };
}
