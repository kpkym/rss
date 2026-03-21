'use client'

import type { Article } from '@/lib/types'
import DOMPurify from 'dompurify'
import { ExternalLink, Loader2, Sparkles, Star, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'

interface ArticleReaderProps {
  article: Article | null
  onToggleFavorite?: (article: Article) => void
  onAnalysisComplete?: (articleId: string, analysis: string, sentiment?: Article['sentiment']) => void
  aiEnabled?: boolean
  profileKey?: string | null
}

export function ArticleReader({ article, onToggleFavorite, onAnalysisComplete, aiEnabled, profileKey }: ArticleReaderProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null)
  const [isAnalyzing, setIsAnalyzing] = useState(false)

  // Use ref for callback to avoid effect re-runs
  const onAnalysisCompleteRef = useRef(onAnalysisComplete)
  useEffect(() => {
    onAnalysisCompleteRef.current = onAnalysisComplete
  }, [onAnalysisComplete])

  // Reset scroll position when article changes, load cached analysis
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0
    }

    if (article?.aiAnalysis) {
      // eslint-disable-next-line react-hooks-extra/no-direct-set-state-in-use-effect
      setAiAnalysis(article.aiAnalysis)
    }
    else {
      // eslint-disable-next-line react-hooks-extra/no-direct-set-state-in-use-effect
      setAiAnalysis(null)
    }
  }, [article?.id, article?.aiAnalysis])

  // Check if article is currently being analyzed (for page refresh scenarios)
  // Poll for completion if analyzing
  useEffect(() => {
    if (!article?.id || !aiEnabled)
      return

    let intervalId: NodeJS.Timeout | null = null
    const abortController = new AbortController()

    const pollBatchStatus = async () => {
      if (abortController.signal.aborted)
        return

      try {
        const pollResponse = await fetch(
          `/api/articles/analyze?id=${encodeURIComponent(article.id)}`,
          { signal: abortController.signal },
        )
        if (pollResponse.ok && !abortController.signal.aborted) {
          const pollData = await pollResponse.json()
          if (!pollData.isAnalyzing) {
            // Analysis complete
            setIsAnalyzing(false)
            if (intervalId) {
              clearInterval(intervalId)
              intervalId = null
            }
            // Set the analysis result if available
            if (pollData.analysis) {
              setAiAnalysis(pollData.analysis)
              onAnalysisCompleteRef.current?.(article.id, pollData.analysis, pollData.sentiment)
            }
          }
        }
      }
      catch (error) {
        // Ignore abort errors and other polling errors
        if (error instanceof Error && error.name !== 'AbortError') {
          // Optionally log non-abort errors
        }
      }
    }

    const checkAnalyzingStatus = async () => {
      try {
        const response = await fetch(
          `/api/articles/analyze?id=${encodeURIComponent(article.id)}`,
          { signal: abortController.signal },
        )
        if (response.ok && !abortController.signal.aborted) {
          const data = await response.json()
          if (data.isAnalyzing) {
            setIsAnalyzing(true)
            // Start polling for completion
            intervalId = setInterval(pollBatchStatus, 2000)
          }
        }
      }
      catch (error) {
        // Ignore abort errors
        if (error instanceof Error && error.name !== 'AbortError') {
          // Optionally log non-abort errors
        }
      }
    }

    checkAnalyzingStatus()

    return () => {
      abortController.abort()
      if (intervalId) {
        clearInterval(intervalId)
      }
    }
  }, [article?.id, aiEnabled])

  const triggerAnalysis = useCallback(async (targetArticle: Article) => {
    setIsAnalyzing(true)
    setAiAnalysis(null)

    try {
      const response = await fetch('/api/articles/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: targetArticle.id,
          title: targetArticle.title,
          contentSnippet: targetArticle.contentSnippet,
          profileKey,
        }),
      })

      if (response.ok) {
        const result = await response.json()
        setAiAnalysis(result.analysis)
        onAnalysisCompleteRef.current?.(targetArticle.id, result.analysis, result.sentiment)
        setIsAnalyzing(false)
      }
      else if (response.status === 409) {
        // Already analyzing, keep isAnalyzing true and let the polling handle it
      }
      else {
        setAiAnalysis('Analysis request failed, please try again later')
        setIsAnalyzing(false)
      }
    }
    catch (error) {
      console.error('AI analysis error:', error)
      setAiAnalysis('Unable to connect to AI service')
      setIsAnalyzing(false)
    }
  }, [profileKey])

  const handleAnalyze = () => {
    if (article) {
      triggerAnalysis(article)
    }
  }

  // Extract content for memoization dependencies
  // Rule: rerender-dependencies - Use primitive dependencies in effects
  const articleContent = article?.content
  const articleSnippet = article?.contentSnippet

  // Memoize sanitized HTML to avoid re-sanitizing on every render
  // Rule: rerender-memo - Extract expensive work into memoized values
  const sanitizedContent = useMemo(() => {
    if (!articleContent && !articleSnippet)
      return ''
    return DOMPurify.sanitize(articleContent || articleSnippet || '', {
      ALLOWED_TAGS: [
        'a',
        'b',
        'i',
        'em',
        'strong',
        'p',
        'br',
        'ul',
        'ol',
        'li',
        'h1',
        'h2',
        'h3',
        'h4',
        'h5',
        'h6',
        'blockquote',
        'pre',
        'code',
        'img',
        'figure',
        'figcaption',
        'table',
        'thead',
        'tbody',
        'tr',
        'th',
        'td',
        'div',
        'span',
        'hr',
        'sub',
        'sup',
        'dl',
        'dt',
        'dd',
        'abbr',
        'cite',
        'section',
        'article',
        'aside',
        'details',
        'summary',
        'mark',
        'time',
        'video',
        'audio',
        'source',
        'picture',
      ],
      ALLOWED_ATTR: [
        'href',
        'src',
        'alt',
        'title',
        'class',
        'id',
        'target',
        'rel',
        'width',
        'height',
        'loading',
        'decoding',
        'srcset',
        'sizes',
        'type',
        'controls',
        'datetime',
        'cite',
      ],
      ALLOW_DATA_ATTR: false,
    })
  }, [articleContent, articleSnippet])

  if (!article) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center text-muted-foreground">
          <p className="text-lg">Select an article to read</p>
          <p className="text-sm mt-1">Choose from the list on the left</p>
        </div>
      </div>
    )
  }

  return (
    <ScrollArea className="h-full" viewportRef={scrollRef}>
      <article className="p-6 max-w-3xl mx-auto">
        <header className="mb-6">
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
            <span>{article.feedName}</span>
            <span>•</span>
            <span>
              {article.pubDate
                ? new Date(article.pubDate).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })
                : 'Unknown date'}
            </span>
          </div>
          <h1 className="text-2xl font-bold leading-tight mb-4">
            {article.title}
          </h1>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <a
                href={article.link}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="mr-2 h-4 w-4" />
                Read original
              </a>
            </Button>
            {onToggleFavorite && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onToggleFavorite(article)}
                title={article.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              >
                <Star
                  className={cn(
                    'h-4 w-4',
                    article.isFavorite && 'fill-yellow-400 text-yellow-400',
                  )}
                />
              </Button>
            )}
            {aiEnabled && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleAnalyze}
                disabled={isAnalyzing}
                title="AI Analysis"
              >
                {isAnalyzing
                  ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )
                  : (
                      <Sparkles className="mr-2 h-4 w-4" />
                    )}
                {isAnalyzing ? 'Analyzing...' : 'AI Analysis'}
              </Button>
            )}
          </div>
        </header>

        {aiAnalysis && (
          <div className="mb-6 p-4 rounded-lg bg-primary/5 border border-primary/20">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Sparkles className="h-4 w-4 text-primary" />
                AI Analysis
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setAiAnalysis(null)}
                className="h-6 w-6 p-0"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap">
              {aiAnalysis}
            </div>
          </div>
        )}

        <div
          className="prose prose-sm dark:prose-invert max-w-none"
          // eslint-disable-next-line react-dom/no-dangerously-set-innerhtml
          dangerouslySetInnerHTML={{ __html: sanitizedContent }}
        />
      </article>
    </ScrollArea>
  )
}
