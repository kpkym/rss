import { NextResponse } from 'next/server'
import { markAllArticlesAsRead } from '@/db'
import { markAllReadBodySchema, safeParse } from '@/lib/validation'

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}))
    const result = safeParse(body, markAllReadBodySchema)
    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.flatten() },
        { status: 400 },
      )
    }

    const feedId = result.data.feedId
    const dbResult = markAllArticlesAsRead(feedId)

    return NextResponse.json({
      success: true,
      count: dbResult.changes,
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
