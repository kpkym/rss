import { NextResponse } from 'next/server'
import { updateFeedGroupSorts } from '@/db'
import { safeParse, updateGroupSortsSchema } from '@/lib/validation'

export const dynamic = 'force-dynamic'

export async function PUT(request: Request) {
  try {
    const body = await request.json()
    const result = safeParse(body, updateGroupSortsSchema)
    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.flatten() },
        { status: 400 },
      )
    }
    updateFeedGroupSorts(result.data.groups)
    return NextResponse.json({ success: true })
  }
  catch (error) {
    console.error('Error updating file sort:', error)
    return NextResponse.json({ error: 'Failed to update file sort' }, { status: 500 })
  }
}
