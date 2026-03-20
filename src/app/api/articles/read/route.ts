import { NextResponse } from 'next/server'
import { markArticleAsRead, markArticlesAsRead } from '@/db'
import { markReadSchema, markSingleReadSchema, safeParse } from '@/lib/validation'

export async function POST(request: Request) {
  try {
    const body = await request.json()

    // Try batch first
    if (body.ids && Array.isArray(body.ids)) {
      const result = safeParse(body, markReadSchema)
      if (!result.success) {
        return NextResponse.json(
          { error: 'Invalid request', details: result.error.flatten() },
          { status: 400 },
        )
      }
      markArticlesAsRead(result.data.ids)
      return NextResponse.json({ success: true, count: result.data.ids.length })
    }

    // Single article
    const result = safeParse(body, markSingleReadSchema)
    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.flatten() },
        { status: 400 },
      )
    }
    markArticleAsRead(result.data.id)
    return NextResponse.json({ success: true })
  }
  catch (error) {
    console.error('Error marking article as read:', error)
    return NextResponse.json(
      { error: 'Failed to mark article as read' },
      { status: 500 },
    )
  }
}
