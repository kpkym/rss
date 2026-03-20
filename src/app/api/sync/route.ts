import { NextResponse } from 'next/server'
import { getProfileByKey } from '@/db'
import { analyzeArticle } from '@/lib/ai-analyzer'
import { syncFolder } from '@/lib/sync-service'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const folder = searchParams.get('p')

    const result = await syncFolder(folder ?? undefined)

    // Run auto-analysis if profile has AI enabled
    const profile = folder ? getProfileByKey(folder) : null
    if (profile?.aiEnabled && result.newArticles.length > 0) {
      const systemPrompt = profile.aiSystemPrompt ?? null

      console.warn(`Starting auto-analysis for ${result.newArticles.length} new articles...`)
      for (const article of result.newArticles) {
        const analysisResult = await analyzeArticle(article, { systemPrompt })
        if (analysisResult) {
          console.warn(`Auto-analyzed article: ${article.title.substring(0, 50)}...`)
        }
      }
      console.warn(`Auto-analysis completed for ${result.newArticles.length} articles`)
    }

    return NextResponse.json({
      success: true,
      totalArticles: result.totalArticles,
      results: result.results,
      analyzedCount: profile?.aiEnabled ? result.newArticles.length : 0,
      timestamp: new Date().toISOString(),
    })
  }
  catch (error) {
    console.error('Error during sync:', error)
    return NextResponse.json(
      { success: false, error: 'Sync failed' },
      { status: 500 },
    )
  }
}
