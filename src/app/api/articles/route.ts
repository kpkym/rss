import { NextResponse } from 'next/server'
import { getArticles } from '@/db'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const feedId = searchParams.get('feedId')
    const favorites = searchParams.get('favorites') === 'true'
    const unread = searchParams.get('unread') === 'true'
    const date = searchParams.get('date') // YYYY-MM-DD format
    const limit = searchParams.get('limit')
    const offset = searchParams.get('offset')

    const result = getArticles({
      feedId: feedId ? Number.parseInt(feedId, 10) : undefined,
      favorites: favorites || undefined,
      unread: unread || undefined,
      date: date || undefined,
      limit: limit ? Number.parseInt(limit, 10) : undefined,
      offset: offset ? Number.parseInt(offset, 10) : undefined,
    })

    // Transform to match frontend Article type
    const transformedArticles = result.articles.map(article => ({
      id: article.id,
      title: article.title,
      link: article.link || '',
      pubDate: article.pubDate || '',
      content: article.content || '',
      contentSnippet: article.contentSnippet || '',
      feedId: article.feedId,
      feedName: article.feedName,
      isRead: article.isRead === 1,
      isFavorite: article.isFavorite === 1,
      aiAnalysis: article.aiAnalysis,
      sentiment: article.sentiment,
    }))

    return NextResponse.json({
      articles: transformedArticles,
      total: result.total,
      hasMore: result.hasMore,
    })
  }
  catch (error) {
    console.error('Error fetching articles:', error)
    return NextResponse.json({ articles: [], total: 0, hasMore: false }, { status: 500 })
  }
}
