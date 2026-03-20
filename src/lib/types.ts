export interface Profile {
  id: number
  key: string
  sort: number
  fetchInterval: number
  aiEnabled: boolean
  aiSystemPrompt: string | null
}

export interface Feed {
  id: number
  profileKey: string
  name: string
  url: string
  sort: number
}

export interface Article {
  id: string
  feedId: number
  feedName: string
  title: string
  link: string
  pubDate: string
  content: string
  contentSnippet: string
  aiAnalysis: string | null
  sentiment: 'up' | 'down' | 'neutral' | null
  isRead: boolean
  isFavorite: boolean
  createdAt: string
}

export interface UnreadCounts {
  total: number
  byFeed: Record<number, number>
}
