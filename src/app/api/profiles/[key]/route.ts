import { NextResponse } from 'next/server'
import { deleteProfileCascade, getProfileByKey, getProfileCount, updateProfile } from '@/db'
import { safeParse, updateProfileSchema } from '@/lib/validation'

export const dynamic = 'force-dynamic'

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  try {
    const { key } = await params
    const body = await request.json()
    const result = safeParse(body, updateProfileSchema)
    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.flatten() },
        { status: 400 },
      )
    }
    const profile = updateProfile(key, result.data)
    return NextResponse.json(profile)
  }
  catch (error) {
    console.error('Error updating profile:', error)
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 })
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  try {
    const { key } = await params

    // Prevent deleting the last profile
    if (getProfileCount() <= 1) {
      return NextResponse.json({ error: 'Cannot delete the last profile' }, { status: 400 })
    }

    // Verify profile exists
    const profile = getProfileByKey(key)
    if (!profile) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
    }

    deleteProfileCascade(key)
    return NextResponse.json({ success: true })
  }
  catch (error) {
    console.error('Error deleting profile:', error)
    return NextResponse.json({ error: 'Failed to delete profile' }, { status: 500 })
  }
}
