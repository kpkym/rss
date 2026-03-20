'use client'

import type { Profile } from '@/lib/types'
import { useCallback, useEffect, useState } from 'react'

export function useProfiles() {
  const [profiles, setProfiles] = useState<Profile[]>([])

  const fetchProfiles = useCallback(async () => {
    try {
      const response = await fetch('/api/profiles')
      if (response.ok) {
        const data = await response.json()
        setProfiles(data)
        return data
      }
    }
    catch (error) {
      console.error('Error fetching profiles:', error)
    }
    return []
  }, [])

  useEffect(() => {
    fetchProfiles()
  }, [fetchProfiles])

  return { profiles, fetchProfiles }
}
