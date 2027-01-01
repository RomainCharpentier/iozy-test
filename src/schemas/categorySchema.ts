import { z } from 'zod'

export const categorySchema = z.object({
  name: z.string().min(1, 'Le nom de la catégorie est obligatoire').trim(),
})

export type CategoryFormData = z.infer<typeof categorySchema>
