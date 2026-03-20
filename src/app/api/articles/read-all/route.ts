import { NextResponse } from 'next/server'
import { markAllArticlesAsRead } from '@/db'

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}))
    const feedId = body.feedId

    const result = markAllArticlesAsRead(feedId)

    return NextResponse.json({
      success: true,
      count: result.changes,
      feedId: feedId || null,
    })
  }
  catch (error) {
    console.error('Error marking all articles as read:', error)
    return NextResponse.json(
      { error: 'Failed to mark all articles as read' },
      { status: 500 },
    )
  }
}
