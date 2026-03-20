'use client'

import type { Article } from '@/lib/types'
import { useCallback, useRef, useState } from 'react'

interface BatchAnalysisState {
  isActive: boolean
  currentIndex: number
  total: number
  currentArticleId: string | null
}

interface UseBatchAnalysisOptions {
  onAnalysisComplete: (articleId: string, analysis: string, sentiment?: Article['sentiment']) => void
  profileKey?: string | null
}

// Exponential backoff polling intervals (ms)
const INITIAL_POLL_INTERVAL = 2000
const MAX_POLL_INTERVAL = 10000
const BACKOFF_MULTIPLIER = 1.5

export function useBatchAnalysis({ onAnalysisComplete, profileKey }: UseBatchAnalysisOptions) {
  const [isMultiSelectMode, setIsMultiSelectMode] = useState(false)
  const [selectedArticleIds, setSelectedArticleIds] = useState<Set<string>>(() => new Set())
  const [batchAnalysis, setBatchAnalysis] = useState<BatchAnalysisState>({
    isActive: false,
    currentIndex: 0,
    total: 0,
    currentArticleId: null,
  })

  // Use ref to store callback to avoid effect re-runs
  const onAnalysisCompleteRef = useRef(onAnalysisComplete)
  onAnalysisCompleteRef.current = onAnalysisComplete

  // Track poll interval for exponential backoff
  const pollIntervalRef = useRef(INITIAL_POLL_INTERVAL)

  // Toggle multi-select mode
  const toggleMultiSelectMode = useCallback(() => {
    setIsMultiSelectMode(prev => !prev)
    setSelectedArticleIds(new Set())
  }, [])

  // Toggle single article selection
  const toggleArticleSelection = useCallback((articleId: string) => {
    setSelectedArticleIds((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(articleId)) {
        newSet.delete(articleId)
      }
      else {
        newSet.add(articleId)
      }
      return newSet
    })
  }, [])

  // Cancel batch analysis
  const cancelBatchAnalysis = useCallback(async () => {
    try {
      await fetch('/api/articles/analyze', { method: 'DELETE' })
      setBatchAnalysis({
        isActive: false,
        currentIndex: 0,
        total: 0,
        currentArticleId: null,
      })
    }
    catch (error) {
      console.error('Error cancelling batch analysis:', error)
    }
  }, [])

  // Poll batch analysis status with exponential backoff
  const pollBatchStatus = useCallback(async (): Promise<boolean> => {
    try {
      const response = await fetch('/api/articles/analyze?batch=status')
      if (response.ok) {
        const data = await response.json()

        // Update completed results
        if (data.completedResults && data.completedResults.length > 0) {
          for (const result of data.completedResults) {
            onAnalysisCompleteRef.current(result.id, result.analysis, result.sentiment)
          }
          // Reset backoff when we get results
          pollIntervalRef.current = INITIAL_POLL_INTERVAL
        }
        else {
          // Increase backoff when no new results
          pollIntervalRef.current = Math.min(
            pollIntervalRef.current * BACKOFF_MULTIPLIER,
            MAX_POLL_INTERVAL,
          )
        }

        if (data.isActive) {
          setBatchAnalysis({
            isActive: true,
            currentIndex: data.currentIndex,
            total: data.total,
            currentArticleId: data.currentArticleId,
          })
          return true // Still active
        }
        else {
          // Analysis complete
          setBatchAnalysis({
            isActive: false,
            currentIndex: 0,
            total: 0,
            currentArticleId: null,
          })
          setIsMultiSelectMode(false)
          setSelectedArticleIds(new Set())
          pollIntervalRef.current = INITIAL_POLL_INTERVAL
          return false // Done
        }
      }
    }
    catch (error) {
      console.error('Error polling batch status:', error)
    }
    return false
  }, [])

  // Start batch analyze selected articles
  const startBatchAnalyze = useCallback(async () => {
    const selectedIds = Array.from(selectedArticleIds)

    if (selectedIds.length === 0)
      return

    try {
      const response = await fetch('/api/articles/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedIds, profileKey }),
      })

      if (response.ok) {
        const result = await response.json()
        if (result.total > 0) {
          setBatchAnalysis({
            isActive: true,
            currentIndex: 0,
            total: result.total,
            currentArticleId: null,
          })

          // Reset backoff
          pollIntervalRef.current = INITIAL_POLL_INTERVAL

          // Start polling for status with exponential backoff
          const poll = async () => {
            const isStillActive = await pollBatchStatus()
            if (isStillActive) {
              setTimeout(poll, pollIntervalRef.current)
            }
          }
          setTimeout(poll, pollIntervalRef.current)
        }
        else {
          // No articles to analyze
          setIsMultiSelectMode(false)
          setSelectedArticleIds(new Set())
        }
      }
    }
    catch (error) {
      console.error('Batch analysis error:', error)
    }
  }, [selectedArticleIds, pollBatchStatus, profileKey])

  return {
    isMultiSelectMode,
    selectedArticleIds,
    batchAnalysis,
    toggleMultiSelectMode,
    toggleArticleSelection,
    cancelBatchAnalysis,
    startBatchAnalyze,
  }
}
