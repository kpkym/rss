'use client'

import type { Article } from '@/lib/types'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { ArticleList } from '@/components/ArticleList'
import { ArticleReader } from '@/components/ArticleReader'
import { Sidebar } from '@/components/Sidebar'
import { useArticles } from '@/hooks/useArticles'
import { useBatchAnalysis } from '@/hooks/useBatchAnalysis'
import { useFeeds } from '@/hooks/useFeeds'
import { useProfiles } from '@/hooks/useProfiles'
import { buildArticleFilters } from '@/lib/date'

export default function Home() {
  return (
    <Suspense fallback={<div className="flex h-screen items-center justify-center">Loading...</div>}>
      <HomeContent />
    </Suspense>
  )
}

function HomeContent() {
  // Get folder from URL params
  const searchParams = useSearchParams()
  const router = useRouter()
  const folder = searchParams.get('p') // 'f' or 'k'

  // Custom hooks for state management
  const { feedGroups, fetchFeeds, reorderFeeds, reorderGroups } = useFeeds({ folder })

  const {
    articles,
    isLoading,
    setIsLoading,
    isLoadingMore,
    hasMore,
    unreadCounts,
    fetchArticles,
    fetchUnreadCounts,
    updateArticle,
    markAsRead,
    markAllAsRead,
    toggleFavorite,
    loadMore,
  } = useArticles({ folder })

  const { profiles } = useProfiles()

  const currentProfile = profiles.find(p => p.key === folder)
  const aiEnabled = currentProfile?.aiEnabled ?? false

  // Local UI state
  const [selectedFeedId, setSelectedFeedId] = useState<number | null>(null)
  const [filterMode, setFilterMode] = useState<'all' | 'favorites' | 'unread'>('all')
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null)
  const [lastSync, setLastSync] = useState<Date | null>(null)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)

  // Handle AI analysis complete - update local cache
  const handleAnalysisComplete = useCallback((articleId: string, analysis: string, sentiment?: Article['sentiment']) => {
    const s = sentiment ?? null
    updateArticle(articleId, { aiAnalysis: analysis, sentiment: s })
    // Update selected article if it's the same
    setSelectedArticle(prev =>
      prev?.id === articleId ? { ...prev, aiAnalysis: analysis, sentiment: s } : prev,
    )
  }, [updateArticle])

  // Batch analysis hook
  const {
    isMultiSelectMode,
    selectedArticleIds,
    batchAnalysis,
    toggleMultiSelectMode,
    toggleArticleSelection,
    cancelBatchAnalysis,
    startBatchAnalyze,
  } = useBatchAnalysis({ onAnalysisComplete: handleAnalysisComplete, profileKey: folder })

  // Redirect to ?folder=f if no folder param
  useEffect(() => {
    if (profiles.length === 0)
      return
    if (!folder || !profiles.find(p => p.key === folder)) {
      router.replace(`/?p=${profiles[0].key}`)
    }
  }, [folder, profiles, router])

  // Trigger sync (fetch from RSS sources and save to database)
  const triggerSync = useCallback(async () => {
    try {
      console.warn('[Sync] Starting sync...')
      const url = folder ? `/api/sync?p=${folder}` : '/api/sync'
      const response = await fetch(url, { method: 'POST' })
      if (response.ok) {
        const result = await response.json()
        console.warn('[Sync] Completed:', result)
        setLastSync(new Date())
        // Fetch updated articles and unread counts from database
        await Promise.all([fetchArticles(), fetchUnreadCounts()])
      }
    }
    catch (error) {
      console.error('[Sync] Error:', error)
    }
  }, [folder, fetchArticles, fetchUnreadCounts])

  // Refetch articles when filters change
  useEffect(() => {
    const filters = buildArticleFilters(selectedFeedId, filterMode, selectedDate)
    fetchArticles(filters)
  }, [selectedFeedId, filterMode, selectedDate, fetchArticles])

  // Initial load
  useEffect(() => {
    async function loadData() {
      setIsLoading(true)

      // Fetch feeds config
      await fetchFeeds()

      // Fetch articles and unread counts (server handles sync automatically)
      await Promise.all([fetchArticles(), fetchUnreadCounts()])

      setIsLoading(false)
    }
    loadData()
  }, [fetchFeeds, fetchArticles, fetchUnreadCounts, setIsLoading])

  // Refresh function (manual refresh)
  const handleRefresh = useCallback(async () => {
    setIsLoading(true)
    await triggerSync()
    setIsLoading(false)
  }, [triggerSync, setIsLoading])

  // Handle article selection and mark as read
  const handleSelectArticle = useCallback(async (article: Article) => {
    setSelectedArticle(article)
    await markAsRead(article)
  }, [markAsRead])

  // Handle mark all read
  const handleMarkAllRead = useCallback(async () => {
    await markAllAsRead(selectedFeedId)
  }, [markAllAsRead, selectedFeedId])

  // Handle toggle favorite
  const handleToggleFavorite = useCallback(async (article: Article) => {
    const newFavoriteStatus = await toggleFavorite(article)
    // Update selected article if it's the same
    if (newFavoriteStatus !== null && selectedArticle?.id === article.id) {
      setSelectedArticle(prev =>
        prev ? { ...prev, isFavorite: newFavoriteStatus } : null,
      )
    }
  }, [toggleFavorite, selectedArticle])

  // Load more articles (infinite scroll)
  const handleLoadMore = useCallback(async () => {
    await loadMore(selectedFeedId, filterMode, selectedDate)
  }, [loadMore, selectedFeedId, filterMode, selectedDate])

  // Memoize favorite count to avoid recalculating on every render
  // Rule: rerender-derived-state - Subscribe to derived values
  const favoriteCount = useMemo(() => articles.filter(a => a.isFavorite).length, [articles])

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar
        feedGroups={feedGroups}
        selectedFeedId={selectedFeedId}
        onSelectFeedId={setSelectedFeedId}
        filterMode={filterMode}
        onSelectFilterMode={setFilterMode}
        onRefresh={handleRefresh}
        onMarkAllRead={handleMarkAllRead}
        onReorderFeeds={reorderFeeds}
        onReorderGroups={reorderGroups}
        lastSync={lastSync}
        unreadCounts={unreadCounts}
        favoriteCount={favoriteCount}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        profiles={profiles}
      />

      <div className="flex flex-1 overflow-hidden">
        <div className="w-80 flex-shrink-0 border-r overflow-hidden">
          <ArticleList
            articles={articles}
            selectedArticle={selectedArticle}
            onSelectArticle={handleSelectArticle}
            isLoading={isLoading}
            filterKey={`${selectedFeedId}-${filterMode}`}
            hasMore={hasMore}
            isLoadingMore={isLoadingMore}
            onLoadMore={handleLoadMore}
            aiEnabled={aiEnabled}
            isMultiSelectMode={isMultiSelectMode}
            selectedArticleIds={selectedArticleIds}
            onToggleArticleSelection={toggleArticleSelection}
            onToggleMultiSelectMode={toggleMultiSelectMode}
            onBatchAnalyze={startBatchAnalyze}
            onCancelBatchAnalysis={cancelBatchAnalysis}
            batchAnalysisState={batchAnalysis}
          />
        </div>

        <div className="flex-1 overflow-hidden">
          <ArticleReader
            article={selectedArticle}
            onToggleFavorite={handleToggleFavorite}
            onAnalysisComplete={handleAnalysisComplete}
            aiEnabled={aiEnabled}
            profileKey={folder}
          />
        </div>
      </div>
    </div>
  )
}
