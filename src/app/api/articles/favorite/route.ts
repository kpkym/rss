import { NextResponse } from 'next/server'
import { toggleFavorite } from '@/db'
import { safeParse, toggleFavoriteSchema } from '@/lib/validation'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const result = safeParse(body, toggleFavoriteSchema)

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.flatten() },
        { status: 400 },
      )
    }

    const { id } = result.data
    const toggleResult = toggleFavorite(id)
    return NextResponse.json({ success: true, ...toggleResult })
  }
  catch (error) {
    console.error('Error toggling favorite:', error)
    return NextResponse.json(
      { error: 'Failed to toggle favorite' },
      { status: 500 },
    )
  }
}
