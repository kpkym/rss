import type { Sentiment } from '@/lib/sentiment'
import { NextResponse } from 'next/server'
import { getAiAnalysis, getArticlesByIds, getArticleWithProfile } from '@/db'
import { analyzeArticle as analyzeArticleShared } from '@/lib/ai-analyzer'
import { parseSentiment } from '@/lib/sentiment'
import { analyzeArticlesBatchSchema, analyzeArticleSchema, safeParse } from '@/lib/validation'

// In-memory set to track articles currently being analyzed
const analyzingArticles = new Set<string>()

// Batch analysis state keyed by batchId to prevent race conditions
interface BatchState {
  isActive: boolean
  currentIndex: number
  total: number
  currentArticleId: string | null
  cancelled: boolean
  completedResults: { id: string, analysis: string, sentiment: Sentiment }[]
  createdAt: number
}

const batchStates = new Map<string, BatchState>()
const BATCH_TIMEOUT_MS = 30 * 60 * 1000 // 30 minutes
const MAX_BATCH_STATES = 50

// Clean up stale batch states periodically
function cleanupStaleBatches() {
  const now = Date.now()
  for (const [batchId, state] of batchStates) {
    if (!state.isActive && now - state.createdAt > BATCH_TIMEOUT_MS) {
      batchStates.delete(batchId)
    }
  }
  // Hard cap: remove oldest inactive batches if over limit
  if (batchStates.size > MAX_BATCH_STATES) {
    const inactive = [...batchStates.entries()]
      .filter(([, s]) => !s.isActive)
      .sort((a, b) => a[1].createdAt - b[1].createdAt)
    for (const [id] of inactive.slice(0, batchStates.size - MAX_BATCH_STATES)) {
      batchStates.delete(id)
    }
  }
}

function generateBatchId(): string {
  return `batch_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
}

function getOrCreateActiveBatch(): { batchId: string, state: BatchState } | null {
  // Find currently active batch (there should only be one at a time for this simple implementation)
  for (const [batchId, state] of batchStates) {
    if (state.isActive) {
      return { batchId, state }
    }
  }
  return null
}

export function isAnalyzing(id: string): boolean {
  return analyzingArticles.has(id)
}

export function getAnalyzingArticles(): string[] {
  return Array.from(analyzingArticles)
}

async function analyzeArticle(id: string, title: string, contentSnippet?: string, systemPrompt?: string | null) {
  return analyzeArticleShared({ id, title, contentSnippet }, { systemPrompt })
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  const batch = searchParams.get('batch')
  const batchId = searchParams.get('batchId')

  // Cleanup stale batches on read
  cleanupStaleBatches()

  // Return batch analysis status
  if (batch === 'status') {
    // If batchId provided, return that specific batch
    if (batchId && batchStates.has(batchId)) {
      const state = batchStates.get(batchId)!
      return NextResponse.json({
        batchId,
        isActive: state.isActive,
        currentIndex: state.currentIndex,
        total: state.total,
        currentArticleId: state.currentArticleId,
        completedResults: state.completedResults,
      })
    }

    // Otherwise return any active batch
    const activeBatch = getOrCreateActiveBatch()
    if (activeBatch) {
      return NextResponse.json({
        batchId: activeBatch.batchId,
        isActive: activeBatch.state.isActive,
        currentIndex: activeBatch.state.currentIndex,
        total: activeBatch.state.total,
        currentArticleId: activeBatch.state.currentArticleId,
        completedResults: activeBatch.state.completedResults,
      })
    }

    return NextResponse.json({
      isActive: false,
      currentIndex: 0,
      total: 0,
      currentArticleId: null,
      completedResults: [],
    })
  }

  if (id) {
    // Check single article
    const isAnalyzing = analyzingArticles.has(id)
    const analysis = !isAnalyzing ? getAiAnalysis(id) : null
    const sentiment = analysis ? parseSentiment(analysis) : null
    return NextResponse.json({ isAnalyzing, analysis, sentiment })
  }

  // Return all analyzing article IDs
  return NextResponse.json({ analyzingIds: Array.from(analyzingArticles) })
}

export async function POST(request: Request) {
  cleanupStaleBatches()

  try {
    const body = await request.json()

    // Handle batch analysis
    if (body.ids && Array.isArray(body.ids)) {
      const batchResult = safeParse(body, analyzeArticlesBatchSchema)
      if (!batchResult.success) {
        return NextResponse.json(
          { error: 'Invalid request', details: batchResult.error.flatten() },
          { status: 400 },
        )
      }

      // Check if there's already an active batch
      const activeBatch = getOrCreateActiveBatch()
      if (activeBatch) {
        return NextResponse.json(
          { error: 'Batch analysis already in progress', batchId: activeBatch.batchId },
          { status: 409 },
        )
      }

      const { ids } = batchResult.data
      const dbArticles = getArticlesByIds(ids)

      // Filter out articles that already have analysis
      const articlesToAnalyze = dbArticles.filter(a => !a.aiAnalysis)

      if (articlesToAnalyze.length === 0) {
        return NextResponse.json({ success: true, message: 'No articles to analyze' })
      }

      // Create new batch state
      const batchId = generateBatchId()
      const batchState: BatchState = {
        isActive: true,
        currentIndex: 0,
        total: articlesToAnalyze.length,
        currentArticleId: null,
        cancelled: false,
        completedResults: [],
        createdAt: Date.now(),
      }
      batchStates.set(batchId, batchState)

      // Process articles sequentially in background (don't await)
      ;(async () => {
        const state = batchStates.get(batchId)
        if (!state)
          return

        for (let i = 0; i < articlesToAnalyze.length; i++) {
          if (state.cancelled)
            break

          const article = articlesToAnalyze[i]
          const articleWithProfile = getArticleWithProfile(article.id)
          const systemPrompt = articleWithProfile?.aiSystemPrompt ?? null
          state.currentIndex = i + 1
          state.currentArticleId = article.id
          analyzingArticles.add(article.id)

          try {
            const result = await analyzeArticle(
              article.id,
              article.title,
              article.contentSnippet || undefined,
              systemPrompt,
            )
            if (result) {
              state.completedResults.push({
                id: article.id,
                analysis: result.analysis,
                sentiment: result.sentiment,
              })
            }
          }
          finally {
            analyzingArticles.delete(article.id)
          }
        }

        // Mark batch as complete (don't delete, keep for status queries)
        state.isActive = false
        state.currentArticleId = null
      })()

      return NextResponse.json({
        success: true,
        message: 'Batch analysis started',
        batchId,
        total: articlesToAnalyze.length,
      })
    }

    // Handle single article analysis
    const singleResult = safeParse(body, analyzeArticleSchema)
    if (!singleResult.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: singleResult.error.flatten() },
        { status: 400 },
      )
    }

    const { id } = singleResult.data

    // Check if already analyzing
    if (analyzingArticles.has(id)) {
      return NextResponse.json(
        { error: 'Article is already being analyzed' },
        { status: 409 },
      )
    }

    // Look up article and profile from DB
    const articleWithProfile = getArticleWithProfile(id)
    if (!articleWithProfile) {
      return NextResponse.json(
        { error: 'Article not found' },
        { status: 404 },
      )
    }

    // Mark as analyzing
    analyzingArticles.add(id)

    try {
      const result = await analyzeArticle(
        id,
        articleWithProfile.title,
        articleWithProfile.contentSnippet || undefined,
        articleWithProfile.aiSystemPrompt,
      )

      if (!result) {
        return NextResponse.json(
          { error: 'AI service request failed' },
          { status: 502 },
        )
      }

      return NextResponse.json({ success: true, analysis: result.analysis, sentiment: result.sentiment })
    }
    finally {
      // Always remove from analyzing set when done
      analyzingArticles.delete(id)
    }
  }
  catch (error) {
    console.error('Error analyzing article:', error)
    return NextResponse.json(
      { error: 'Failed to analyze article' },
      { status: 500 },
    )
  }
}

// Cancel batch analysis
export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url)
  const batchId = searchParams.get('batchId')

  if (batchId) {
    const state = batchStates.get(batchId)
    if (state?.isActive) {
      state.cancelled = true
      return NextResponse.json({ success: true, message: 'Batch analysis cancelled', batchId })
    }
    return NextResponse.json({ success: false, message: 'Batch not found or not active' })
  }

  // Cancel any active batch
  const activeBatch = getOrCreateActiveBatch()
  if (activeBatch) {
    activeBatch.state.cancelled = true
    return NextResponse.json({ success: true, message: 'Batch analysis cancelled', batchId: activeBatch.batchId })
  }

  return NextResponse.json({ success: false, message: 'No batch analysis in progress' })
}
