import { NextResponse } from 'next/server'
import { createFeed, deleteFeed, getFeedsByProfileKey, updateFeed, updateFeedSorts } from '@/db'
import { createFeedSchema, deleteFeedSchema, safeParse, updateFeedSchema, updateFeedSortsSchema } from '@/lib/validation'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const folder = searchParams.get('p') // 'f' or 'k'

    const feeds = getFeedsByProfileKey(folder ?? 'f')

    return NextResponse.json(feeds)
  }
  catch (error) {
    console.error('Error reading feeds config:', error)
    return NextResponse.json([], { status: 500 })
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json()
    const result = safeParse(body, updateFeedSortsSchema)
    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.flatten() },
        { status: 400 },
      )
    }
    updateFeedSorts(result.data.feeds)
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
    const result = safeParse(body, createFeedSchema)
    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.flatten() },
        { status: 400 },
      )
    }
    const feed = createFeed(result.data)
    return NextResponse.json(feed)
  }
  catch (error) {
    console.error('Error creating feed:', error)
    return NextResponse.json({ error: 'Failed to create feed' }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json()
    const result = safeParse(body, updateFeedSchema)
    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.flatten() },
        { status: 400 },
      )
    }
    const feed = updateFeed(result.data.id, result.data)
    return NextResponse.json(feed)
  }
  catch (error) {
    console.error('Error updating feed:', error)
    return NextResponse.json({ error: 'Failed to update feed' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json()
    const result = safeParse(body, deleteFeedSchema)
    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.flatten() },
        { status: 400 },
      )
    }
    deleteFeed(result.data.id)
    return NextResponse.json({ success: true })
  }
  catch (error) {
    console.error('Error deleting feed:', error)
    return NextResponse.json({ error: 'Failed to delete feed' }, { status: 500 })
  }
}
