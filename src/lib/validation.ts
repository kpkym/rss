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

// Sync folder schema - accepts any non-empty string profile key
export const syncFolderSchema = z.object({
  t: z.string().min(1).max(32).optional(),
})

export type SyncFolderInput = z.infer<typeof syncFolderSchema>

// Mark single article read schema
export const markSingleReadSchema = z.object({
  id: z.string().min(1),
})

export type MarkSingleReadInput = z.infer<typeof markSingleReadSchema>

// Feed group schemas
export const createFeedGroupSchema = z.object({
  name: z.string().min(1).max(255),
  profileKey: z.string().min(1).max(32),
  sort: z.number().int().nonnegative().optional().default(0),
})

export const updateFeedGroupSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1).max(255).optional(),
  profileKey: z.string().min(1).max(32).optional(),
  sort: z.number().int().nonnegative().optional(),
})

export const deleteFeedGroupSchema = z.object({
  id: z.number().int().positive(),
})

// Feed schemas
export const createFeedSchema = z.object({
  groupId: z.number().int().positive(),
  name: z.string().min(1).max(255),
  url: z.string().url().max(2048),
  sort: z.number().int().nonnegative().optional().default(0),
})

export const deleteFeedSchema = z.object({
  id: z.number().int().positive(),
})

export const updateFeedSortsSchema = z.object({
  feeds: z.array(z.object({
    id: z.number().int().positive(),
    sort: z.number().int().nonnegative(),
  })).min(1),
})

export const updateGroupSortsSchema = z.object({
  groups: z.array(z.object({
    id: z.number().int().positive(),
    sort: z.number().int().nonnegative(),
  })).min(1),
})

// Profile update schema
export const updateProfileSchema = z.object({
  sort: z.number().int().nonnegative().optional(),
  fetchInterval: z.number().int().positive().max(1440).optional(),
  aiEnabled: z.boolean().optional(),
  aiSystemPrompt: z.string().max(10000).nullable().optional(),
})

// Mark all read schema (with proper validation instead of swallowed errors)
export const markAllReadBodySchema = z.object({
  feedId: z.number().int().positive().optional(),
}).optional().default({})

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
