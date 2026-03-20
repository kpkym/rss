import { z } from 'zod'

// Article filters schema
export const articleFiltersSchema = z.object({
  feedId: z.coerce.number().int().positive().optional(),
  favorites: z.coerce.boolean().optional(),
  unread: z.coerce.boolean().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format').optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  offset: z.coerce.number().int().nonnegative().optional(),
})

export type ArticleFiltersInput = z.infer<typeof articleFiltersSchema>

// Mark articles read schema
export const markReadSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(1000),
})

export type MarkReadInput = z.infer<typeof markReadSchema>

// Mark all articles read schema
export const markAllReadSchema = z.object({
  feedId: z.coerce.number().int().positive().optional(),
})

export type MarkAllReadInput = z.infer<typeof markAllReadSchema>

// Toggle favorite schema
export const toggleFavoriteSchema = z.object({
  id: z.string().min(1),
})

export type ToggleFavoriteInput = z.infer<typeof toggleFavoriteSchema>

// Analyze article schema (single)
export const analyzeArticleSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  contentSnippet: z.string().optional(),
})

export type AnalyzeArticleInput = z.infer<typeof analyzeArticleSchema>

// Analyze articles batch schema
export const analyzeArticlesBatchSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(100),
})

export type AnalyzeArticlesBatchInput = z.infer<typeof analyzeArticlesBatchSchema>

// Sync folder schema
export const syncFolderSchema = z.object({
  t: z.enum(['f', 'k']).optional(),
})

export type SyncFolderInput = z.infer<typeof syncFolderSchema>

// Mark single article read schema
export const markSingleReadSchema = z.object({
  id: z.string().min(1),
})

export type MarkSingleReadInput = z.infer<typeof markSingleReadSchema>

/**
 * Parse and validate request parameters from URLSearchParams
 */
export function parseSearchParams<T extends z.ZodType>(
  searchParams: URLSearchParams,
  schema: T,
): z.infer<T> {
  const params: Record<string, string> = {}
  searchParams.forEach((value, key) => {
    params[key] = value
  })
  return schema.parse(params)
}

/**
 * Safely parse and validate, returning null on error
 */
export function safeParse<T extends z.ZodType>(
  data: unknown,
  schema: T,
): { success: true, data: z.infer<T> } | { success: false, error: z.ZodError } {
  const result = schema.safeParse(data)
  if (result.success) {
    return { success: true, data: result.data }
  }
  return { success: false, error: result.error }
}
