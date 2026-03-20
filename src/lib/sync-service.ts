import crypto from 'node:crypto'
import Parser from 'rss-parser'
import { getAllFeeds, getFeedsByProfileKey, upsertArticlesAndGetNewIds } from '@/db'

const parser = new Parser({
  timeout: 10000,
  headers: {
    Accept: 'application/rss+xml, application/xml, text/xml',
  },
})

export interface SyncResult {
  totalArticles: number
  newArticles: ArticleToAnalyze[]
  results: FeedSyncResult[]
}

export interface ArticleToAnalyze {
  id: string
  title: string
  contentSnippet?: string
}

export interface FeedSyncResult {
  feed: string
  success: boolean
  count?: number
  newCount?: number
  error?: string
}

/**
 * Normalize date to ISO format for consistent sorting
 */
function normalizeDate(dateStr: string | undefined): string {
  if (!dateStr)
    return ''
  try {
    const date = new Date(dateStr)
    if (Number.isNaN(date.getTime()))
      return dateStr
    return date.toISOString()
  }
  catch {
    return dateStr
  }
}

/**
 * Sync a single feed row and accumulate results
 */
async function syncFeed(
  feed: { id: number, name: string, url: string },
  totalArticles: { count: number },
  newArticlesList: ArticleToAnalyze[],
  results: FeedSyncResult[],
): Promise<void> {
  try {
    const feedData = await parser.parseURL(feed.url)
    const feedLastBuildDate = feedData.lastBuildDate

    const articles = feedData.items.map((item, index) => {
      const uniqueKey = item.guid || item.link || `${feed.url}-${item.title || ''}-${index}`
      return {
        id: crypto.createHash('sha256').update(`${feed.id}-${uniqueKey}`).digest('hex').substring(0, 32),
        title: item.title || 'Untitled',
        link: item.link || '',
        pubDate: normalizeDate(item.pubDate || item.isoDate || feedLastBuildDate),
        content: item.content || item['content:encoded'] || '',
        contentSnippet: item.contentSnippet || '',
        feedId: feed.id,
      }
    })

    const newArticleIds = upsertArticlesAndGetNewIds(articles)
    totalArticles.count += articles.length

    if (newArticleIds.length > 0) {
      const newArticles = articles.filter(a => newArticleIds.includes(a.id))
      newArticlesList.push(...newArticles.map(a => ({
        id: a.id,
        title: a.title,
        contentSnippet: a.contentSnippet || undefined,
      })))
    }

    results.push({
      feed: feed.name,
      success: true,
      count: articles.length,
      newCount: newArticleIds.length,
    })
  }
  catch (error) {
    console.error(`Error syncing feed ${feed.name}:`, error)
    results.push({
      feed: feed.name,
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    })
  }
}

/**
 * Sync feeds from a specific folder, or all feeds if no folder given
 */
export async function syncFolder(folder?: string): Promise<SyncResult> {
  const feeds = folder ? getFeedsByProfileKey(folder) : getAllFeeds()

  if (feeds.length === 0) {
    return { totalArticles: 0, newArticles: [], results: [] }
  }

  const totalArticles = { count: 0 }
  const newArticlesList: ArticleToAnalyze[] = []
  const results: FeedSyncResult[] = []

  await Promise.all(
    feeds.map(feed => syncFeed(feed, totalArticles, newArticlesList, results)),
  )

  return { totalArticles: totalArticles.count, newArticles: newArticlesList, results }
}

/**
 * Sync all feeds
 */
export async function syncAllFeeds(): Promise<SyncResult> {
  return syncFolder()
}
