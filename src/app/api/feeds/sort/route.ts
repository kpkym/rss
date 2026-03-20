import { NextResponse } from 'next/server'
import { updateFeedGroupSorts } from '@/db'

export const dynamic = 'force-dynamic'

export async function PUT(request: Request) {
  try {
    const body = await request.json()
    updateFeedGroupSorts(body.groups)
    return NextResponse.json({ success: true })
  }
  catch (error) {
    console.error('Error updating file sort:', error)
    return NextResponse.json({ error: 'Failed to update file sort' }, { status: 500 })
  }
}
