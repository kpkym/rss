'use client'

import type { Article } from '@/lib/types'
import { CheckSquare, Loader2, Sparkles, Star, X } from 'lucide-react'
import { memo, useCallback, useEffect, useRef, useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { formatRelativeTime } from '@/lib/date'
import { cn } from '@/lib/utils'

interface ArticleListProps {
  articles: Article[]
  selectedArticle: Article | null
  onSelectArticle: (article: Article) => void
  isLoading: boolean
  filterKey: string
  hasMore: boolean
  isLoadingMore: boolean
  onLoadMore: () => void
  aiEnabled?: boolean
  // Multi-select props
  isMultiSelectMode?: boolean
  selectedArticleIds?: Set<string>
  onToggleArticleSelection?: (articleId: string) => void
  onToggleMultiSelectMode?: () => void
  onBatchAnalyze?: () => void
  onCancelBatchAnalysis?: () => void
  batchAnalysisState?: {
    isActive: boolean
    currentIndex: number
    total: number
    currentArticleId: string | null
  }
}

function getSentimentBgClass(sentiment: Article['sentiment'], aiEnabled?: boolean): string {
  if (!aiEnabled || !sentiment)
    return ''

  switch (sentiment) {
    case 'up':
      return 'bg-green-50 dark:bg-green-950/30'
    case 'down':
      return 'bg-red-50 dark:bg-red-950/30'
    case 'neutral':
      return 'bg-yellow-50 dark:bg-yellow-950/30'
    default:
      return ''
  }
}

interface ArticleItemProps {
  article: Article
  isSelected: boolean
  isMultiSelectMode: boolean
  isChecked: boolean
  isCurrentlyAnalyzing: boolean
  aiEnabled?: boolean
  onSelect: () => void
  onToggleSelection: () => void
}

const ArticleItem = memo(({
  article,
  isSelected,
  isMultiSelectMode,
  isChecked,
  isCurrentlyAnalyzing,
  aiEnabled,
  onSelect,
  onToggleSelection,
}: ArticleItemProps) => {
  return (
    <button
      className={cn(
        'w-full px-4 py-3 text-left transition-colors border-l-4 border-l-transparent',
        getSentimentBgClass(article.sentiment, aiEnabled) || 'bg-background',
        'hover:brightness-95 dark:hover:brightness-110',
        isSelected && !isMultiSelectMode && 'border-l-primary brightness-95 dark:brightness-110',
        article.isRead && 'opacity-70',
        isCurrentlyAnalyzing && 'ring-2 ring-primary ring-inset',
      )}
      onClick={() => {
        if (isMultiSelectMode) {
          onToggleSelection()
        }
        else {
          onSelect()
        }
      }}
    >
      <div className="flex items-start gap-2">
        {isMultiSelectMode && (
          <input
            type="checkbox"
            checked={isChecked}
            onChange={onToggleSelection}
            className="mt-1 h-4 w-4 rounded border-input accent-primary"
            onClick={e => e.stopPropagation()}
          />
        )}
        {!isMultiSelectMode && !article.isRead && (
          <span className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full bg-primary" />
        )}
        <h3 className={cn(
          'line-clamp-2 text-sm flex-1',
          article.isRead ? 'font-normal text-muted-foreground' : 'font-semibold',
        )}
        >
          {article.title}
        </h3>
        {article.isFavorite && (
          <Star className="h-3.5 w-3.5 flex-shrink-0 fill-yellow-400 text-yellow-400" />
        )}
      </div>
      <div className={cn(
        'mt-1 flex items-center gap-2 text-xs text-muted-foreground',
        !isMultiSelectMode && !article.isRead && 'ml-4',
        isMultiSelectMode && 'ml-6',
      )}
      >
        <span className="truncate max-w-[120px]">{article.feedName}</span>
        <span>•</span>
        <span>
          {article.pubDate
            ? formatRelativeTime(article.pubDate)
            : 'Unknown date'}
        </span>
      </div>
      {article.contentSnippet && (
        <p className={cn(
          'mt-2 text-xs text-muted-foreground line-clamp-2',
          !isMultiSelectMode && !article.isRead && 'ml-4',
          isMultiSelectMode && 'ml-6',
        )}
        >
          {article.contentSnippet}
        </p>
      )}
    </button>
  )
})
ArticleItem.displayName = 'ArticleItem'

export function ArticleList({
  articles,
  selectedArticle,
  onSelectArticle,
  isLoading,
  filterKey,
  hasMore,
  isLoadingMore,
  onLoadMore,
  aiEnabled,
  isMultiSelectMode,
  selectedArticleIds,
  onToggleArticleSelection,
  onToggleMultiSelectMode,
  onBatchAnalyze,
  onCancelBatchAnalysis,
  batchAnalysisState,
}: ArticleListProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [loadMoreElement, setLoadMoreElement] = useState<HTMLDivElement | null>(null)
  // Rule: rerender-transitions - Use startTransition for non-urgent updates
  const [_isPending, startTransition] = useTransition()

  // Callback ref to capture the load more element
  const loadMoreRef = useCallback((node: HTMLDivElement | null) => {
    setLoadMoreElement(node)
  }, [])

  // Reset scroll position when filter changes
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0
    }
  }, [filterKey])

  // Memoize IntersectionObserver callback to avoid recreation
  // Rule: rerender-move-effect-to-event - Stabilize callback references
  const handleIntersect = useCallback((entries: IntersectionObserverEntry[]) => {
    const target = entries[0]
    if (target.isIntersecting && hasMore && !isLoadingMore) {
      // Use transition for non-urgent load more
      startTransition(() => {
        onLoadMore()
      })
    }
  }, [hasMore, isLoadingMore, onLoadMore, startTransition])

  // Infinite scroll with IntersectionObserver
  useEffect(() => {
    const scrollContainer = scrollRef.current
    if (!loadMoreElement || !scrollContainer)
      return

    const observer = new IntersectionObserver(handleIntersect, {
      root: scrollContainer,
      rootMargin: '200px',
      threshold: 0,
    })

    observer.observe(loadMoreElement)
    return () => observer.disconnect()
  }, [loadMoreElement, handleIntersect])
  // Loading skeleton for better perceived performance
  if (isLoading) {
    return (
      <div className="flex flex-col h-full">
        {aiEnabled && (
          <div className="flex items-center gap-2 p-2 border-b flex-shrink-0">
            <Skeleton className="h-8 w-24" />
          </div>
        )}
        <div className="flex-1 divide-y">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={`skeleton-${i}`} className="px-4 py-3">
              <div className="flex items-start gap-2">
                <Skeleton className="mt-1.5 h-2 w-2 rounded-full flex-shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                </div>
              </div>
              <div className="mt-2 ml-4 flex items-center gap-2">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-3 w-16" />
              </div>
              <Skeleton className="mt-2 ml-4 h-3 w-full" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (articles.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-muted-foreground">No articles found</div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Multi-select toolbar - only for finance folder */}
      {aiEnabled && (
        <div className="flex items-center gap-2 p-2 border-b flex-shrink-0">
          <Button
            variant={isMultiSelectMode ? 'secondary' : 'ghost'}
            size="sm"
            onClick={onToggleMultiSelectMode}
          >
            <CheckSquare className="h-4 w-4 mr-1" />
            {isMultiSelectMode ? 'Exit Selection' : 'Batch Select'}
          </Button>

          {isMultiSelectMode && selectedArticleIds && selectedArticleIds.size > 0 && (
            <>
              <span className="text-sm text-muted-foreground">
                {selectedArticleIds.size}
                {' '}
                selected
              </span>

              {batchAnalysisState?.isActive
                ? (
                    <>
                      <span className="text-sm text-primary">
                        Analyzing
                        {' '}
                        {batchAnalysisState.currentIndex}
                        /
                        {batchAnalysisState.total}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={onCancelBatchAnalysis}
                      >
                        <X className="h-4 w-4 mr-1" />
                        Cancel
                      </Button>
                    </>
                  )
                : (
                    <Button
                      variant="default"
                      size="sm"
                      onClick={onBatchAnalyze}
                    >
                      <Sparkles className="h-4 w-4 mr-1" />
                      Batch AI Analysis
                    </Button>
                  )}
            </>
          )}
        </div>
      )}

      <ScrollArea className="flex-1" viewportRef={scrollRef}>
        <div className="divide-y">
          {articles.map(article => (
            <ArticleItem
              key={article.id}
              article={article}
              isSelected={selectedArticle?.id === article.id}
              isMultiSelectMode={isMultiSelectMode ?? false}
              isChecked={selectedArticleIds?.has(article.id) ?? false}
              isCurrentlyAnalyzing={batchAnalysisState?.currentArticleId === article.id}
              aiEnabled={aiEnabled}
              onSelect={() => onSelectArticle(article)}
              onToggleSelection={() => onToggleArticleSelection?.(article.id)}
            />
          ))}
        </div>
        {/* Infinite scroll trigger */}
        <div ref={loadMoreRef} className="py-4 flex justify-center">
          {isLoadingMore && (
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
