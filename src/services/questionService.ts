/**
 * Service de questions - Gestion du stockage et manipulation des questions
 */
import type { Category, Question, QuestionsData, SavedQuestion } from '@/types'
import { questionsApi, ApiError } from '@/api'

/**
 * Service de questions - API publique
 */
export class QuestionService {
  /**
   * Récupère toutes les questions
   */
  static async getAllQuestions(): Promise<Question[]> {
    return Object.values(await this.loadQuestions()).flat()
  }

  /**
   * Charge les questions depuis le serveur.
   * Lève une erreur en cas d'échec : ne jamais renvoyer de données vides qui pourraient
   * ensuite être sauvegardées et écraser le fichier.
   */
  static async loadQuestions(): Promise<QuestionsData> {
    try {
      return await questionsApi.getAll()
    } catch (error) {
      console.error('Erreur lors du chargement des questions:', error)
      throw error
    }
  }

  /**
   * Ajoute une question sur le serveur
   */
  static async addQuestion(question: Question): Promise<SavedQuestion> {
    try {
      return await questionsApi.create(question)
    } catch (error) {
      console.error("Erreur lors de l'ajout de la question:", error)
      if (error instanceof ApiError) {
        throw error
      }
      throw new Error(error instanceof Error ? error.message : 'Failed to add question', {
        cause: error,
      })
    }
  }

  /**
   * Supprime une question du serveur
   * Si category est fourni, supprime seulement de cette catégorie
   * Sinon, supprime la question complètement
   */
  static async deleteQuestion(questionId: string, category?: Category): Promise<void> {
    try {
      await questionsApi.delete(questionId, category)
    } catch (error) {
      console.error('Erreur lors de la suppression de la question:', error)
      if (error instanceof ApiError) {
        throw error
      }
      throw new Error(error instanceof Error ? error.message : 'Failed to delete question', {
        cause: error,
      })
    }
  }

  /**
   * Vrai si une modification a été refusée parce que la question a changé ailleurs
   * depuis qu'on l'a lue (409, A-09) : rien n'a été écrasé.
   */
  static isConflict(error: unknown): boolean {
    return error instanceof ApiError && error.status === 409
  }

  /** Vrai si le serveur réserve la banque à son éditeur et que cet appareil n'en est pas (401, A-12). */
  static isUnauthorized(error: unknown): boolean {
    return error instanceof ApiError && error.status === 401
  }

  /**
   * Met à jour une question sur le serveur, en une seule opération : le serveur retire
   * l'ancienne version de toutes ses catégories et range la nouvelle dans le même
   * enregistrement. Si la mise à jour échoue, l'ancienne version reste intacte.
   */
  static async updateQuestion(
    questionId: string,
    updatedQuestion: Question
  ): Promise<SavedQuestion> {
    try {
      return await questionsApi.update(questionId, updatedQuestion)
    } catch (error) {
      console.error('Erreur lors de la mise à jour de la question:', error)
      throw error
    }
  }
}
