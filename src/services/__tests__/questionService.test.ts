/**
 * Tests du service de questions : aucune perte de données lors de la sauvegarde
 */
import { vi, beforeEach } from 'vitest'
import type { Question } from '@/types'

const { getAll, saveAll, update, create, remove } = vi.hoisted(() => ({
  getAll: vi.fn(),
  saveAll: vi.fn(),
  update: vi.fn(),
  create: vi.fn(),
  remove: vi.fn(),
}))

vi.mock('@/api', () => ({
  questionsApi: { getAll, saveAll, update, create, delete: remove },
  ApiError: class ApiError extends Error {},
}))

import { QuestionService } from '@/services/questionService'

const q = (id: string, category: Question['category']): Question => ({
  id,
  category,
  type: 'video',
  mediaUrl: `https://youtu.be/${id}`,
  answer: id,
})

describe('QuestionService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  describe('updateQuestion', () => {
    it('envoie une seule mise à jour, sans supprimer puis recréer', async () => {
      const updated = q('a', 'animes')
      update.mockResolvedValue(updated)
      await expect(QuestionService.updateQuestion('a', updated)).resolves.toEqual(updated)
      expect(update).toHaveBeenCalledWith('a', updated)
      expect(remove).not.toHaveBeenCalled()
      expect(create).not.toHaveBeenCalled()
    })

    it('un échec est remonté à l’éditeur (la question reste telle quelle côté serveur)', async () => {
      update.mockRejectedValue(new Error('réseau'))
      await expect(QuestionService.updateQuestion('a', q('a', 'animes'))).rejects.toThrow('réseau')
      expect(remove).not.toHaveBeenCalled()
    })
  })

  it('n’écrit jamais la banque entière (A-09) : plus de saveQuestions', () => {
    expect((QuestionService as unknown as Record<string, unknown>).saveQuestions).toBeUndefined()
  })

  describe('loadQuestions', () => {
    it('propage une erreur de chargement au lieu de renvoyer des données vides', async () => {
      getAll.mockRejectedValue(new Error('Failed to fetch'))
      await expect(QuestionService.loadQuestions()).rejects.toThrow('Failed to fetch')
      await expect(QuestionService.getAllQuestions()).rejects.toThrow('Failed to fetch')
    })
  })
})
