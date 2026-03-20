import { NextResponse } from 'next/server'
import { createFeed, deleteFeed, getFeedGroupsByProfileKey, updateFeedSorts } from '@/db'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const folder = searchParams.get('p') // 'f' or 'k'

    const groups = getFeedGroupsByProfileKey(folder ?? 'f')

    return NextResponse.json(groups)
  }
  catch (error) {
    console.error('Error reading feeds config:', error)
    return NextResponse.json([], { status: 500 })
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json()
    updateFeedSorts(body.feeds)
    return NextResponse.json({ success: true })
  }
  catch (error) {
    console.error('Error saving feeds config:', error)
    return NextResponse.json({ error: 'Failed to save feeds' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const feed = createFeed(body)
    return NextResponse.json(feed)
  }
  catch (error) {
    console.error('Error creating feed:', error)
    return NextResponse.json({ error: 'Failed to create feed' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json()
    deleteFeed(body.id)
    return NextResponse.json({ success: true })
  }
  catch (error) {
    console.error('Error deleting feed:', error)
    return NextResponse.json({ error: 'Failed to delete feed' }, { status: 500 })
  }
}
