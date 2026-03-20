import { NextResponse } from 'next/server'
import { createProfile, getAllProfiles, getProfileCount } from '@/db'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const profiles = getAllProfiles()
    return NextResponse.json(profiles)
  }
  catch (error) {
    console.error('Error fetching profiles:', error)
    return NextResponse.json([], { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { key } = body

    if (!key?.trim()) {
      return NextResponse.json({ error: 'Key is required' }, { status: 400 })
    }

    const sanitized = key.trim().toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 32)
    if (!sanitized) {
      return NextResponse.json({ error: 'Invalid key' }, { status: 400 })
    }

    const existing = getAllProfiles()
    if (existing.some(p => p.key === sanitized)) {
      return NextResponse.json({ error: 'Key already exists' }, { status: 400 })
    }

    const sort = getProfileCount() + 1
    const profile = createProfile({ key: sanitized, sort })
    return NextResponse.json(profile)
  }
  catch (error) {
    console.error('Error creating profile:', error)
    return NextResponse.json({ error: 'Failed to create profile' }, { status: 500 })
  }
}
