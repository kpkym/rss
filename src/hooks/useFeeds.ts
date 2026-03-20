'use client'

import type { FeedGroup } from '@/lib/types'
import { useCallback, useState } from 'react'

interface UseFeedsOptions {
  folder: string | null
}

export function useFeeds({ folder }: UseFeedsOptions) {
  const [feedGroups, setFeedGroups] = useState<FeedGroup[]>([])

  // Fetch feeds from config
  const fetchFeeds = useCallback(async () => {
    try {
      const url = folder ? `/api/feeds?p=${folder}` : '/api/feeds'
      const response = await fetch(url)
      if (response.ok) {
        const data = await response.json()
        setFeedGroups(data)
        return data
      }
    }
    catch (error) {
      console.error('Error fetching feeds config:', error)
    }
    return []
  }, [folder])

  // Handle feed reorder within a group
  const reorderFeeds = useCallback(async (groupId: number, feedSorts: { id: number, sort: number }[]) => {
    // Optimistically update UI
    setFeedGroups(prevGroups =>
      prevGroups.map(group =>
        group.id === groupId
          ? {
              ...group,
              feeds: group.feeds.map((feed) => {
                const updated = feedSorts.find(s => s.id === feed.id)
                return updated ? { ...feed, sort: updated.sort } : feed
              }).sort((a, b) => a.sort - b.sort),
            }
          : group,
      ),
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

  // Handle feed group reorder
  const reorderGroups = useCallback(async (groupSorts: { id: number, sort: number }[]) => {
    // Optimistically update UI by updating sort in groups
    setFeedGroups(prevGroups =>
      prevGroups.map((group) => {
        const updated = groupSorts.find(s => s.id === group.id)
        return updated ? { ...group, sort: updated.sort } : group
      }).sort((a, b) => a.sort - b.sort),
    )

    try {
      const response = await fetch('/api/feeds/sort', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groups: groupSorts }),
      })

      if (!response.ok) {
        console.error('Error saving group order')
        fetchFeeds()
      }
    }
    catch (error) {
      console.error('Error reordering groups:', error)
      fetchFeeds()
    }
  }, [fetchFeeds])

  return {
    feedGroups,
    fetchFeeds,
    reorderFeeds,
    reorderGroups,
  }
}
