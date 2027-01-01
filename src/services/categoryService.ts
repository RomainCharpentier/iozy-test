/**
 * Service de gestion des catégories
 */
import type { CategoryInfo } from '@/types'
import { categoriesApi, ApiError } from '@/api'
import { rememberThemes } from '@/lib/game/knownThemes'

/**
 * Charge les catégories depuis le serveur
 */
export async function loadCategories(): Promise<CategoryInfo[]> {
  try {
    const categories = await categoriesApi.getAll()
    rememberThemes(categories)
    return categories
  } catch (error) {
    console.error('Erreur lors du chargement des catégories:', error)
    return []
  }
}

/**
 * Crée une nouvelle catégorie
 */
export async function createCategory(category: CategoryInfo): Promise<CategoryInfo> {
  try {
    return await categoriesApi.create(category)
  } catch (error) {
    console.error('Erreur lors de la création de la catégorie:', error)
    if (error instanceof ApiError) {
      throw error
    }
    throw new Error(error instanceof Error ? error.message : 'Failed to create category', {
      cause: error,
    })
  }
}

/**
 * Met à jour une catégorie
 */
export async function updateCategory(
  categoryId: string,
  updates: Partial<CategoryInfo>
): Promise<CategoryInfo> {
  try {
    return await categoriesApi.update(categoryId, updates)
  } catch (error) {
    console.error('Erreur lors de la mise à jour de la catégorie:', error)
    if (error instanceof ApiError) {
      throw error
    }
    throw new Error(error instanceof Error ? error.message : 'Failed to update category', {
      cause: error,
    })
  }
}

/** Les extraits d'un thème à supprimer ; `shared` : aussi rangés ailleurs, ils restent */
export interface ThemeExtracts {
  count: number
  shared: number
}

/**
 * Supprime une catégorie. S'il lui reste des extraits, rien ne part et leur nombre est rendu :
 * rappeler avec `withQuestions` les supprime aussi.
 */
export async function deleteCategory(
  categoryId: string,
  withQuestions = false
): Promise<ThemeExtracts | null> {
  try {
    await categoriesApi.delete(categoryId, withQuestions)
    return null
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) return error.response as ThemeExtracts
    console.error('Erreur lors de la suppression de la catégorie:', error)
    throw error
  }
}
