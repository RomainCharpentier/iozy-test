import { z } from 'zod'

export const categorySchema = z.object({
  name: z.string().min(1, 'Le nom de la catégorie est obligatoire').trim(),
  group: z.string(),
  icon: z.string().optional(),
  tone: z.string().optional(),
})

export type CategoryFormData = z.infer<typeof categorySchema>
