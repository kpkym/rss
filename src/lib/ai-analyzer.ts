import type { Sentiment } from './sentiment'
import process from 'node:process'
import { saveAiAnalysisWithSentiment } from '@/db'
import { parseSentiment } from './sentiment'

function getAiServiceUrl(): string | undefined {
  const url = process.env.AI_SERVICE_URL
  if (!url)
    return undefined
  try {
    const parsed = new URL(url)
    return parsed.href
  }
  catch {
    console.error(`[AI Analyzer] Invalid AI_SERVICE_URL: ${url}`)
    return undefined
  }
}

function getAiTimeout(): number {
  const raw = process.env.AI_TIMEOUT
  if (!raw)
    return 30000
  const parsed = Number(raw)
  if (Number.isNaN(parsed) || parsed <= 0) {
    console.error(`[AI Analyzer] Invalid AI_TIMEOUT: ${raw}, using default 30000ms`)
    return 30000
  }
  return parsed
}

export interface AnalysisResult {
  analysis: string
  sentiment: Sentiment
}

export interface ArticleToAnalyze {
  id: string
  title: string
  contentSnippet?: string
}

export async function analyzeArticle(
  article: ArticleToAnalyze,
  options: { save?: boolean, systemPrompt?: string | null } = { save: true },
): Promise<AnalysisResult | null> {
  const message = article.title + (article.contentSnippet ? `\n\n${article.contentSnippet}` : '')

  const serviceUrl = getAiServiceUrl()
  if (!serviceUrl) {
    return null
  }

  const timeout = getAiTimeout()

  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), timeout)

    const aiResponse = await fetch(serviceUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        system_prompt: options.systemPrompt ?? null,
      }),
      signal: controller.signal,
    })

    clearTimeout(timeoutId)

    if (!aiResponse.ok) {
      console.error(`AI analysis failed for article ${article.id}: HTTP ${aiResponse.status}`)
      return null
    }

    const result = await aiResponse.json()
    const analysis = result.response || result.message || JSON.stringify(result)
    const sentiment = parseSentiment(analysis)

    if (options.save !== false) {
      saveAiAnalysisWithSentiment(article.id, analysis, sentiment)
    }

    return { analysis, sentiment }
  }
  catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      console.error(`AI analysis timeout for article ${article.id}`)
    }
    else {
      console.error(`Error analyzing article ${article.id}:`, error)
    }
    return null
  }
}

export async function analyzeArticles(
  articles: ArticleToAnalyze[],
  options: {
    onProgress?: (current: number, total: number, articleId: string) => void
    onComplete?: (articleId: string, result: AnalysisResult | null) => void
    shouldCancel?: () => boolean
    systemPrompt?: string | null
  } = {},
): Promise<Map<string, AnalysisResult>> {
  const results = new Map<string, AnalysisResult>()

  for (let i = 0; i < articles.length; i++) {
    if (options.shouldCancel?.()) {
      break
    }

    const article = articles[i]
    options.onProgress?.(i + 1, articles.length, article.id)

    const result = await analyzeArticle(article, { systemPrompt: options.systemPrompt })

    if (result) {
      results.set(article.id, result)
    }

    options.onComplete?.(article.id, result)
  }

  return results
}
