import { NextResponse } from 'next/server'
import { getFeedIdsByProfileKey, getUnreadCounts } from '@/db'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const folder = searchParams.get('p') // 'f' or 'k'

    const date = searchParams.get('date') // 'YYYY-MM-DD'
    const feedIds = folder ? getFeedIdsByProfileKey(folder) : undefined

    const unreadCounts = getUnreadCounts(feedIds, date || undefined)

    // Convert array to object and compute total in single pass
    const countsByFeed: Record<number, number> = {}
    let total = 0
    for (const item of unreadCounts) {
      countsByFeed[item.feedId] = item.count
      total += item.count
    }

    return NextResponse.json({
      total,
      byFeed: countsByFeed,
    })
  }
  catch (error) {
    console.error('Error fetching unread counts:', error)
    return NextResponse.json(
      { total: 0, byFeed: {} },
      { status: 500 },
    )
  }
}
