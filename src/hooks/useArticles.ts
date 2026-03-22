'use client'

import type { ArticleFilters } from '@/lib/date'
import type { Article, UnreadCounts } from '@/lib/types'
import { useCallback, useRef, useState } from 'react'
import { buildArticleFilters } from '@/lib/date'

interface UseArticlesOptions {
  folder: string | null
  pageSize?: number
}

export function useArticles({ folder, pageSize = 30 }: UseArticlesOptions) {
  const [articles, setArticles] = useState<Article[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [unreadCounts, setUnreadCounts] = useState<UnreadCounts>({ total: 0, byFeed: {} })
  const articlesLengthRef = useRef(0)

  // Fetch unread counts
  const fetchUnreadCounts = useCallback(async (date?: string) => {
    try {
      const params = new URLSearchParams()
      if (folder)
        params.set('p', folder)
      if (date)
        params.set('date', date)
      const url = `/api/articles/unread?${params.toString()}`
      const response = await fetch(url)
      if (response.ok) {
        const data = await response.json()
        setUnreadCounts(data)
      }
    }
    catch (error) {
      console.error('Error fetching unread counts:', error)
    }
  }, [folder])

  // Fetch articles from database with filters
  const fetchArticles = useCallback(async (filters?: ArticleFilters, append = false) => {
    try {
      const params = new URLSearchParams()
      if (filters?.feedId)
        params.set('feedId', String(filters.feedId))
      if (filters?.favorites)
        params.set('favorites', 'true')
      if (filters?.unread)
        params.set('unread', 'true')
      if (filters?.date)
        params.set('date', filters.date)
      params.set('limit', String(pageSize))
      params.set('offset', append ? String(articlesLengthRef.current) : '0')

      const url = `/api/articles?${params.toString()}`
      const response = await fetch(url)
      if (response.ok) {
        const data = await response.json()
        if (append) {
          setArticles((prev) => {
            const newArticles = [...prev, ...data.articles]
            articlesLengthRef.current = newArticles.length
            return newArticles
          })
        }
        else {
          setArticles(data.articles)
          articlesLengthRef.current = data.articles.length
        }
        setHasMore(data.hasMore)
      }
    }
    catch (error) {
      console.error('Error fetching articles:', error)
    }
  }, [pageSize])

  // Update article in local state
  const updateArticle = useCallback((articleId: string, updates: Partial<Article>) => {
    setArticles(prev =>
      prev.map(a => a.id === articleId ? { ...a, ...updates } : a),
    )
  }, [])

  // Update all articles matching a condition
  const updateArticlesWhere = useCallback((
    predicate: (article: Article) => boolean,
    updates: Partial<Article>,
  ) => {
    setArticles(prev =>
      prev.map(a => predicate(a) ? { ...a, ...updates } : a),
    )
  }, [])

  // Mark article as read
  const markAsRead = useCallback(async (article: Article) => {
    if (article.isRead)
      return

    try {
      const response = await fetch('/api/articles/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: article.id }),
      })

      if (response.ok) {
        updateArticle(article.id, { isRead: true })
        setUnreadCounts(prev => ({
          total: Math.max(0, prev.total - 1),
          byFeed: {
            ...prev.byFeed,
            [article.feedId]: Math.max(0, (prev.byFeed[article.feedId] || 0) - 1),
          },
        }))
      }
    }
    catch (error) {
      console.error('Error marking article as read:', error)
    }
  }, [updateArticle])

  // Mark all articles as read
  const markAllAsRead = useCallback(async (feedId: number | null) => {
    try {
      const response = await fetch('/api/articles/read-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feedId }),
      })

      if (response.ok) {
        updateArticlesWhere(
          a => feedId === null || a.feedId === feedId,
          { isRead: true },
        )

        if (feedId !== null) {
          setUnreadCounts(prev => ({
            total: Math.max(0, prev.total - (prev.byFeed[feedId] || 0)),
            byFeed: {
              ...prev.byFeed,
              [feedId]: 0,
            },
          }))
        }
        else {
          setUnreadCounts({ total: 0, byFeed: {} })
        }
      }
    }
    catch (error) {
      console.error('Error marking all articles as read:', error)
    }
  }, [updateArticlesWhere])

  // Toggle favorite
  const toggleFavorite = useCallback(async (article: Article): Promise<boolean | null> => {
    try {
      const response = await fetch('/api/articles/favorite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: article.id }),
      })

      if (response.ok) {
        const result = await response.json()
        updateArticle(article.id, { isFavorite: result.isFavorite })
        return result.isFavorite
      }
    }
    catch (error) {
      console.error('Error toggling favorite:', error)
    }
    return null
  }, [updateArticle])

  // Load more articles (infinite scroll)
  const loadMore = useCallback(async (
    selectedFeedId: number | null,
    filterMode: 'all' | 'favorites' | 'unread',
    selectedDate: Date | null,
  ) => {
    if (isLoadingMore || !hasMore)
      return

    setIsLoadingMore(true)
    const filters = buildArticleFilters(selectedFeedId, filterMode, selectedDate)
    await fetchArticles(filters, true)
    setIsLoadingMore(false)
  }, [isLoadingMore, hasMore, fetchArticles])

  return {
    articles,
    isLoading,
    setIsLoading,
    isLoadingMore,
    hasMore,
    unreadCounts,
    fetchArticles,
    fetchUnreadCounts,
    updateArticle,
    updateArticlesWhere,
    markAsRead,
    markAllAsRead,
    toggleFavorite,
    loadMore,
  }
}
