'use client'

import type { Feed } from '@/lib/types'
import { useCallback, useState } from 'react'

interface UseFeedsOptions {
  folder: string | null
}

export function useFeeds({ folder }: UseFeedsOptions) {
  const [feeds, setFeeds] = useState<Feed[]>([])

  const fetchFeeds = useCallback(async () => {
    try {
      const url = folder ? `/api/feeds?p=${folder}` : '/api/feeds'
      const response = await fetch(url)
      if (response.ok) {
        const data = await response.json()
        setFeeds(data)
        return data
      }
    }
    catch (error) {
      console.error('Error fetching feeds config:', error)
    }
    return []
  }, [folder])

  const reorderFeeds = useCallback(async (feedSorts: { id: number, sort: number }[]) => {
    setFeeds(prev =>
      prev.map((feed) => {
        const updated = feedSorts.find(s => s.id === feed.id)
        return updated ? { ...feed, sort: updated.sort } : feed
      }).sort((a, b) => a.sort - b.sort),
    )

    try {
      const response = await fetch('/api/feeds', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feeds: feedSorts }),
      })

      if (!response.ok) {
        console.error('Error saving feed order')
        fetchFeeds()
      }
    }
    catch (error) {
      console.error('Error reordering feeds:', error)
      fetchFeeds()
    }
  }, [fetchFeeds])

  return {
    feeds,
    fetchFeeds,
    reorderFeeds,
  }
}
