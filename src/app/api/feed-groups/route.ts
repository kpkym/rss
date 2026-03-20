import { NextResponse } from 'next/server'
import { createFeedGroup, deleteFeedGroup, getAllFeedGroups, updateFeedGroup } from '@/db'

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
    const group = createFeedGroup(body)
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
    const group = updateFeedGroup(body.id, body)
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
    deleteFeedGroup(body.id)
    return NextResponse.json({ success: true })
  }
  catch (error) {
    console.error('Error deleting feed group:', error)
    return NextResponse.json({ error: 'Failed to delete feed group' }, { status: 500 })
  }
}
