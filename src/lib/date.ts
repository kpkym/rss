/**
 * Format a date as relative time (e.g., "5 minutes ago", "2 days ago")
 * Native implementation to replace date-fns formatDistanceToNow
 */
export function formatRelativeTime(date: Date | string, options?: { addSuffix?: boolean }): string {
  const now = new Date()
  const target = typeof date === 'string' ? new Date(date) : date

  if (Number.isNaN(target.getTime())) {
    return 'Unknown date'
  }

  const diffMs = now.getTime() - target.getTime()
  const diffSec = Math.floor(diffMs / 1000)
  const diffMin = Math.floor(diffSec / 60)
  const diffHour = Math.floor(diffMin / 60)
  const diffDay = Math.floor(diffHour / 24)
  const diffWeek = Math.floor(diffDay / 7)
  const diffMonth = Math.floor(diffDay / 30)
  const diffYear = Math.floor(diffDay / 365)

  let result: string

  if (diffSec < 60) {
    result = 'less than a minute'
  }
  else if (diffMin < 60) {
    result = diffMin === 1 ? '1 minute' : `${diffMin} minutes`
  }
  else if (diffHour < 24) {
    result = diffHour === 1 ? '1 hour' : `${diffHour} hours`
  }
  else if (diffDay < 7) {
    result = diffDay === 1 ? '1 day' : `${diffDay} days`
  }
  else if (diffWeek < 4) {
    result = diffWeek === 1 ? '1 week' : `${diffWeek} weeks`
  }
  else if (diffMonth < 12) {
    result = diffMonth === 1 ? '1 month' : `${diffMonth} months`
  }
  else {
    result = diffYear === 1 ? '1 year' : `${diffYear} years`
  }

  if (options?.addSuffix !== false) {
    return `${result} ago`
  }

  return result
}

/**
 * Format a date for display
 */
export function formatDate(date: Date | string, options?: Intl.DateTimeFormatOptions): string {
  const target = typeof date === 'string' ? new Date(date) : date

  if (Number.isNaN(target.getTime())) {
    return 'Unknown date'
  }

  const defaultOptions: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }

  return new Intl.DateTimeFormat('en-US', options ?? defaultOptions).format(target)
}

/**
 * Format date as YYYY-MM-DD
 */
export function formatDateISO(date: Date | string): string {
  const target = typeof date === 'string' ? new Date(date) : date

  if (Number.isNaN(target.getTime())) {
    return 'Unknown date'
  }

  const year = target.getFullYear()
  const month = String(target.getMonth() + 1).padStart(2, '0')
  const day = String(target.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

/**
 * Format time as HH:mm:ss
 */
export function formatTime(date: Date | string): string {
  const target = typeof date === 'string' ? new Date(date) : date

  if (Number.isNaN(target.getTime())) {
    return 'Unknown time'
  }

  const hours = String(target.getHours()).padStart(2, '0')
  const minutes = String(target.getMinutes()).padStart(2, '0')
  const seconds = String(target.getSeconds()).padStart(2, '0')

  return `${hours}:${minutes}:${seconds}`
}

export interface ArticleFilters {
  feedId?: number
  favorites?: boolean
  unread?: boolean
  date?: string
}

/**
 * Build article filters object from component state
 */
export function buildArticleFilters(
  selectedFeedId: number | null,
  filterMode: 'all' | 'favorites' | 'unread',
  selectedDate: Date | null,
): ArticleFilters | undefined {
  const filters: ArticleFilters = {}

  if (selectedFeedId) {
    filters.feedId = selectedFeedId
  }
  if (filterMode === 'favorites') {
    filters.favorites = true
  }
  if (filterMode === 'unread') {
    filters.unread = true
  }
  if (selectedDate) {
    filters.date = formatDateISO(selectedDate)
  }

  return Object.keys(filters).length > 0 ? filters : undefined
}
