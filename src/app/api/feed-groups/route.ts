import { NextResponse } from 'next/server'
import { createFeedGroup, deleteFeedGroup, getAllFeedGroups, updateFeedGroup } from '@/db'
import { createFeedGroupSchema, deleteFeedGroupSchema, safeParse, updateFeedGroupSchema } from '@/lib/validation'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const groups = getAllFeedGroups()
    return NextResponse.json(groups)
  }
  catch (error) {
    console.error('Error fetching feed groups:', error)
    return NextResponse.json([], { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const result = safeParse(body, createFeedGroupSchema)
    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.flatten() },
        { status: 400 },
      )
    }
    const group = createFeedGroup(result.data)
    return NextResponse.json(group)
  }
  catch (error) {
    console.error('Error creating feed group:', error)
    return NextResponse.json({ error: 'Failed to create feed group' }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json()
    const result = safeParse(body, updateFeedGroupSchema)
    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.flatten() },
        { status: 400 },
      )
    }
    const { id, ...data } = result.data
    const group = updateFeedGroup(id, data)
    return NextResponse.json(group)
  }
  catch (error) {
    console.error('Error updating feed group:', error)
    return NextResponse.json({ error: 'Failed to update feed group' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json()
    const result = safeParse(body, deleteFeedGroupSchema)
    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.flatten() },
        { status: 400 },
      )
    }
    deleteFeedGroup(result.data.id)
    return NextResponse.json({ success: true })
  }
  catch (error) {
    console.error('Error deleting feed group:', error)
    return NextResponse.json({ error: 'Failed to delete feed group' }, { status: 500 })
  }
}
