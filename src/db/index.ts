import type { Feed, FeedGroup } from '../lib/types'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import Database from 'better-sqlite3'
import { and, count, desc, eq, inArray, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import * as schema from './schema'
import { articles, feedGroups, feeds, profiles } from './schema'

// Ensure data directory exists
const DB_DIR = `${process.cwd()}/data`
const DB_PATH = `${DB_DIR}/rss.db`

if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true })
}

const sqlite = new Database(DB_PATH)
sqlite.pragma('journal_mode = DELETE')

export const db = drizzle({ client: sqlite, schema })

// For existing databases: seed the Drizzle migration journal so the initial migration is skipped
{
  const hasJournal = sqlite.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='__drizzle_migrations'`).get()
  const hasExistingTables = sqlite.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='articles'`).get()
  if (!hasJournal && hasExistingTables) {
    sqlite.exec(`
      CREATE TABLE IF NOT EXISTS __drizzle_migrations (
        id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        hash text NOT NULL,
        created_at numeric
      );
    `)
    sqlite.prepare(`INSERT INTO __drizzle_migrations (hash, created_at) VALUES (?, ?)`).run('0000_brave_cable', Date.now())
    // Drop legacy settings table
    sqlite.exec('DROP TABLE IF EXISTS settings')
  }
}

// Run Drizzle migrations
migrate(db, { migrationsFolder: path.join(process.cwd(), 'drizzle') })

// Seed default profiles if table is empty
{
  const profileCount = sqlite.prepare('SELECT COUNT(*) as count FROM profiles').get() as { count: number }
  if (profileCount.count === 0) {
    const defaultPrompt = `你是一位资深财经分析师。请对以下财经新闻进行简要分析：
1. 核心要点：用1-2句话概括新闻主旨
2. 市场影响：分析对相关行业/公司/市场的潜在影响
3. 投资启示：给出简洁的投资建议或风险提示
4. 市场方向：请在最后一行标注 "market: up" 或 "market: down" 或 "market: neutral"
请用简洁专业的语言回答，避免冗长。`
    sqlite.prepare('INSERT INTO profiles (key, sort, fetch_interval, ai_enabled, ai_system_prompt) VALUES (?, ?, ?, ?, ?)').run('f', 1, 10, 1, defaultPrompt)
    sqlite.prepare('INSERT INTO profiles (key, sort, fetch_interval, ai_enabled, ai_system_prompt) VALUES (?, ?, ?, ?, ?)').run('k', 2, 10, 0, null)
  }
}

// Types
export type DBArticle = typeof articles.$inferSelect

export interface ArticleFilters {
  feedId?: number
  favorites?: boolean
  unread?: boolean
  date?: string
  limit?: number
  offset?: number
}

export interface ArticleRow extends DBArticle {
  feedName: string
}

export interface PaginatedArticles {
  articles: ArticleRow[]
  total: number
  hasMore: boolean
}

// Article operations
export function upsertArticle(article: {
  id: string
  title: string
  link?: string
  pubDate?: string
  content?: string
  contentSnippet?: string
  feedId: number
}) {
  return db.insert(articles).values({
    id: article.id,
    title: article.title,
    link: article.link ?? null,
    pubDate: article.pubDate ?? null,
    content: article.content ?? null,
    contentSnippet: article.contentSnippet ?? null,
    feedId: article.feedId,
  }).onConflictDoUpdate({
    target: articles.id,
    set: {
      title: article.title,
      link: article.link ?? null,
      pubDate: article.pubDate ?? null,
      content: article.content ?? null,
      contentSnippet: article.contentSnippet ?? null,
      feedId: article.feedId,
    },
  })
}

export function upsertArticles(items: Parameters<typeof upsertArticle>[0][]) {
  return db.transaction((tx) => {
    for (const article of items) {
      tx.insert(articles).values({
        id: article.id,
        title: article.title,
        link: article.link ?? null,
        pubDate: article.pubDate ?? null,
        content: article.content ?? null,
        contentSnippet: article.contentSnippet ?? null,
        feedId: article.feedId,
      }).onConflictDoUpdate({
        target: articles.id,
        set: {
          title: article.title,
          link: article.link ?? null,
          pubDate: article.pubDate ?? null,
          content: article.content ?? null,
          contentSnippet: article.contentSnippet ?? null,
          feedId: article.feedId,
        },
      }).run()
    }
  })
}

export function upsertArticlesAndGetNewIds(items: Parameters<typeof upsertArticle>[0][]): string[] {
  if (items.length === 0)
    return []

  const ids = items.map(a => a.id)
  const existing = db.select({ id: articles.id })
    .from(articles)
    .where(inArray(articles.id, ids))
    .all()
  const existingIds = new Set(existing.map(a => a.id))

  // Inline the upsert transaction here to avoid nested db.transaction() calls
  db.transaction((tx) => {
    for (const article of items) {
      tx.insert(articles).values({
        id: article.id,
        title: article.title,
        link: article.link ?? null,
        pubDate: article.pubDate ?? null,
        content: article.content ?? null,
        contentSnippet: article.contentSnippet ?? null,
        feedId: article.feedId,
      }).onConflictDoUpdate({
        target: articles.id,
        set: {
          title: article.title,
          link: article.link ?? null,
          pubDate: article.pubDate ?? null,
          content: article.content ?? null,
          contentSnippet: article.contentSnippet ?? null,
          feedId: article.feedId,
        },
      }).run()
    }
  })

  return items.filter(a => !existingIds.has(a.id)).map(a => a.id)
}

export function getArticles(filters?: ArticleFilters): PaginatedArticles {
  const conditions = []

  if (filters?.feedId) {
    conditions.push(eq(articles.feedId, filters.feedId))
  }
  if (filters?.favorites) {
    conditions.push(eq(articles.isFavorite, 1))
  }
  if (filters?.unread) {
    conditions.push(eq(articles.isRead, 0))
  }
  if (filters?.date) {
    conditions.push(sql`date(${articles.pubDate}) = ${filters.date}`)
  }

  const limit = filters?.limit ?? 30
  const offset = filters?.offset ?? 0
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined

  // Use window function for total count in single query
  const rows = db.select({
    id: articles.id,
    title: articles.title,
    link: articles.link,
    pubDate: articles.pubDate,
    content: articles.content,
    contentSnippet: articles.contentSnippet,
    feedId: articles.feedId,
    feedName: feeds.name,
    isRead: articles.isRead,
    isFavorite: articles.isFavorite,
    aiAnalysis: articles.aiAnalysis,
    sentiment: articles.sentiment,
    createdAt: articles.createdAt,
    totalCount: sql<number>`count(*) over()`.as('total_count'),
  })
    .from(articles)
    .leftJoin(feeds, eq(articles.feedId, feeds.id))
    .where(whereClause)
    .orderBy(desc(sql`datetime(${articles.pubDate})`))
    .limit(limit)
    .offset(offset)
    .all()

  const total = rows.length > 0 ? rows[0].totalCount : 0
  const articleList = rows.map(({ totalCount, ...article }) => ({
    ...article,
    feedName: article.feedName ?? '',
  }))

  return {
    articles: articleList,
    total,
    hasMore: offset + articleList.length < total,
  }
}

export function markArticleAsRead(id: string) {
  return db.update(articles).set({ isRead: 1 }).where(eq(articles.id, id)).run()
}

export function markArticlesAsRead(ids: string[]) {
  return db.transaction((tx) => {
    for (const id of ids) {
      tx.update(articles).set({ isRead: 1 }).where(eq(articles.id, id)).run()
    }
  })
}

export function markAllArticlesAsRead(feedId?: number): { changes: number } {
  if (feedId) {
    const stmt = sqlite.prepare('UPDATE articles SET is_read = 1 WHERE feed_id = ? AND is_read = 0')
    return stmt.run(feedId) as { changes: number }
  }
  const stmt = sqlite.prepare('UPDATE articles SET is_read = 1 WHERE is_read = 0')
  return stmt.run() as { changes: number }
}

export function getUnreadCounts(feedIds?: number[]): { feedId: number, count: number }[] {
  if (feedIds && feedIds.length > 0) {
    return db.select({
      feedId: articles.feedId,
      count: count(),
    })
      .from(articles)
      .where(and(eq(articles.isRead, 0), inArray(articles.feedId, feedIds)))
      .groupBy(articles.feedId)
      .all()
  }
  return db.select({
    feedId: articles.feedId,
    count: count(),
  })
    .from(articles)
    .where(eq(articles.isRead, 0))
    .groupBy(articles.feedId)
    .all()
}

export function getArticleCount(): number {
  const result = db.select({ count: count() }).from(articles).get()
  return result?.count ?? 0
}

// Favorite operations
export function toggleFavorite(id: string): { isFavorite: boolean } {
  const article = db.select({ isFavorite: articles.isFavorite })
    .from(articles)
    .where(eq(articles.id, id))
    .get()

  if (!article) {
    throw new Error(`Article not found: ${id}`)
  }

  const newValue = article.isFavorite ? 0 : 1
  db.update(articles).set({ isFavorite: newValue }).where(eq(articles.id, id)).run()

  return { isFavorite: newValue === 1 }
}

export function getFavoriteArticles(): DBArticle[] {
  return db.select()
    .from(articles)
    .where(eq(articles.isFavorite, 1))
    .orderBy(desc(sql`datetime(${articles.pubDate})`))
    .all()
}

export function getFavoriteCount(): number {
  const result = db.select({ count: count() })
    .from(articles)
    .where(eq(articles.isFavorite, 1))
    .get()
  return result?.count ?? 0
}

// AI Analysis operations
export function saveAiAnalysis(id: string, analysis: string): void {
  db.update(articles).set({ aiAnalysis: analysis }).where(eq(articles.id, id)).run()
}

export function saveAiAnalysisWithSentiment(id: string, analysis: string, sentiment: string | null): void {
  db.update(articles).set({ aiAnalysis: analysis, sentiment }).where(eq(articles.id, id)).run()
}

export function getAiAnalysis(id: string): string | null {
  const result = db.select({ aiAnalysis: articles.aiAnalysis })
    .from(articles)
    .where(eq(articles.id, id))
    .get()
  return result?.aiAnalysis ?? null
}

export function getArticlesByIds(ids: string[]): DBArticle[] {
  if (ids.length === 0)
    return []
  return db.select().from(articles).where(inArray(articles.id, ids)).all()
}

// Profile operations
function mapProfile(row: typeof profiles.$inferSelect): import('../lib/types').Profile {
  return {
    id: row.id,
    key: row.key,
    sort: row.sort,
    fetchInterval: row.fetchInterval,
    aiEnabled: !!row.aiEnabled,
    aiSystemPrompt: row.aiSystemPrompt,
  }
}

export function getAllProfiles(): import('../lib/types').Profile[] {
  return db.select().from(profiles).orderBy(profiles.sort).all().map(mapProfile)
}

export function getProfileByKey(key: string): import('../lib/types').Profile | null {
  const row = db.select().from(profiles).where(eq(profiles.key, key)).get()
  return row ? mapProfile(row) : null
}

export function getProfileCount(): number {
  const result = db.select({ count: count() }).from(profiles).get()
  return result?.count ?? 0
}

export function createProfile(data: { key: string, sort: number }): import('../lib/types').Profile {
  const result = db.insert(profiles).values({
    key: data.key,
    sort: data.sort,
  }).returning().get()
  if (!result)
    throw new Error('Failed to create profile')
  return mapProfile(result)
}

export function updateProfile(key: string, data: Partial<{ sort: number, fetchInterval: number, aiEnabled: boolean, aiSystemPrompt: string | null }>): import('../lib/types').Profile {
  const updateData: Partial<typeof profiles.$inferInsert> = {}
  if (data.fetchInterval !== undefined)
    updateData.fetchInterval = data.fetchInterval
  if (data.sort !== undefined)
    updateData.sort = data.sort
  if (data.aiEnabled !== undefined)
    updateData.aiEnabled = data.aiEnabled ? 1 : 0
  if (data.aiSystemPrompt !== undefined)
    updateData.aiSystemPrompt = data.aiSystemPrompt

  const result = db.update(profiles).set(updateData).where(eq(profiles.key, key)).returning().get()
  if (!result)
    throw new Error(`Profile not found: ${key}`)
  return mapProfile(result)
}

export function deleteProfileCascade(key: string): void {
  db.transaction((tx) => {
    // 1. Find all feed groups for this profile
    const groups = tx.select({ id: feedGroups.id }).from(feedGroups).where(eq(feedGroups.profileKey, key)).all()
    const groupIds = groups.map(g => g.id)

    if (groupIds.length > 0) {
      // 2. Find all feeds in those groups
      const feedRows = tx.select({ id: feeds.id }).from(feeds).where(inArray(feeds.groupId, groupIds)).all()
      const feedIds = feedRows.map(f => f.id)

      // 3. Delete articles for those feeds
      if (feedIds.length > 0) {
        tx.delete(articles).where(inArray(articles.feedId, feedIds)).run()
      }

      // 4. Delete feeds in those groups
      tx.delete(feeds).where(inArray(feeds.groupId, groupIds)).run()

      // 5. Delete feed groups
      tx.delete(feedGroups).where(inArray(feedGroups.id, groupIds)).run()
    }

    // 6. Delete the profile
    tx.delete(profiles).where(eq(profiles.key, key)).run()
  })
}

export function getDefaultProfileKey(): string {
  const profile = db.select({ key: profiles.key }).from(profiles).orderBy(profiles.sort).limit(1).get()
  return profile?.key ?? 'f'
}

export function getMinFetchInterval(): number {
  const allProfiles = getAllProfiles()
  if (allProfiles.length === 0)
    return 10
  return Math.min(...allProfiles.map(p => p.fetchInterval))
}

// Feed Groups CRUD
function mapFeedGroup(group: typeof feedGroups.$inferSelect, groupFeeds: Feed[]): FeedGroup {
  return {
    id: group.id,
    name: group.name,
    profileKey: group.profileKey,
    sort: group.sort,
    feeds: groupFeeds,
  }
}

function mapFeed(feed: typeof feeds.$inferSelect): Feed {
  return {
    id: feed.id,
    groupId: feed.groupId,
    name: feed.name,
    url: feed.url,
    sort: feed.sort,
  }
}

export function getFeedGroupsByProfileKey(profileKey: string): FeedGroup[] {
  const groups = db.select()
    .from(feedGroups)
    .where(eq(feedGroups.profileKey, profileKey))
    .orderBy(feedGroups.sort)
    .all()

  const groupIds = groups.map(g => g.id)
  if (groupIds.length === 0)
    return []

  const feedRows = db.select()
    .from(feeds)
    .where(inArray(feeds.groupId, groupIds))
    .orderBy(feeds.sort)
    .all()

  const feedsByGroup = new Map<number, Feed[]>()
  for (const feed of feedRows) {
    const list = feedsByGroup.get(feed.groupId) ?? []
    list.push(mapFeed(feed))
    feedsByGroup.set(feed.groupId, list)
  }

  return groups.map(g => mapFeedGroup(g, feedsByGroup.get(g.id) ?? []))
}

export function getAllFeedGroups(): FeedGroup[] {
  const groups = db.select().from(feedGroups).orderBy(feedGroups.sort).all()
  const feedRows = db.select().from(feeds).orderBy(feeds.sort).all()

  const feedsByGroup = new Map<number, Feed[]>()
  for (const feed of feedRows) {
    const list = feedsByGroup.get(feed.groupId) ?? []
    list.push(mapFeed(feed))
    feedsByGroup.set(feed.groupId, list)
  }

  return groups.map(g => mapFeedGroup(g, feedsByGroup.get(g.id) ?? []))
}

export function createFeedGroup(data: { name: string, profileKey: string, sort: number }): FeedGroup {
  const result = db.insert(feedGroups).values(data).returning().get()
  if (!result)
    throw new Error('Failed to create feed group')
  return mapFeedGroup(result, [])
}

export function updateFeedGroup(id: number, data: Partial<{ name: string, profileKey: string, sort: number }>): FeedGroup {
  const result = db.update(feedGroups).set(data).where(eq(feedGroups.id, id)).returning().get()
  if (!result)
    throw new Error(`Feed group not found: ${id}`)
  const groupFeeds = db.select().from(feeds).where(eq(feeds.groupId, id)).orderBy(feeds.sort).all().map(mapFeed)
  return mapFeedGroup(result, groupFeeds)
}

export function deleteFeedGroup(id: number): void {
  db.delete(feedGroups).where(eq(feedGroups.id, id)).run()
}

export function updateFeedGroupSorts(sorts: { id: number, sort: number }[]): void {
  db.transaction((tx) => {
    for (const { id, sort } of sorts) {
      tx.update(feedGroups).set({ sort }).where(eq(feedGroups.id, id)).run()
    }
  })
}

// Feeds CRUD
export function createFeed(data: { groupId: number, name: string, url: string, sort: number }): Feed {
  const result = db.insert(feeds).values({
    groupId: data.groupId,
    name: data.name,
    url: data.url,
    sort: data.sort,
  }).returning().get()
  if (!result)
    throw new Error('Failed to create feed')
  return mapFeed(result)
}

export function updateFeed(id: number, data: Partial<{ groupId: number, name: string, url: string, sort: number }>): Feed {
  const updateData: Partial<typeof feeds.$inferInsert> = {}
  if (data.groupId !== undefined)
    updateData.groupId = data.groupId
  if (data.name !== undefined)
    updateData.name = data.name
  if (data.url !== undefined)
    updateData.url = data.url
  if (data.sort !== undefined)
    updateData.sort = data.sort

  const result = db.update(feeds).set(updateData).where(eq(feeds.id, id)).returning().get()
  if (!result)
    throw new Error(`Feed not found: ${id}`)
  return mapFeed(result)
}

export function deleteFeed(id: number): void {
  db.delete(feeds).where(eq(feeds.id, id)).run()
}

export function updateFeedSorts(sorts: { id: number, sort: number }[]): void {
  db.transaction((tx) => {
    for (const { id, sort } of sorts) {
      tx.update(feeds).set({ sort }).where(eq(feeds.id, id)).run()
    }
  })
}

export function getAllFeeds(): Feed[] {
  return db.select().from(feeds).orderBy(feeds.sort).all().map(mapFeed)
}

export function getFeedsByProfileKey(profileKey: string): Feed[] {
  const groups = db.select({ id: feedGroups.id })
    .from(feedGroups)
    .where(eq(feedGroups.profileKey, profileKey))
    .all()
  const groupIds = groups.map(g => g.id)
  if (groupIds.length === 0)
    return []
  return db.select()
    .from(feeds)
    .where(inArray(feeds.groupId, groupIds))
    .orderBy(feeds.sort)
    .all()
    .map(mapFeed)
}

export function getFeedIdsByProfileKey(profileKey: string): number[] {
  return getFeedsByProfileKey(profileKey).map(f => f.id)
}

// Health check
export function healthCheck(): { ping: number } | null {
  return sqlite.prepare('SELECT 1 as ping').get() as { ping: number } | null
}

// Close database connection
export function closeDatabase() {
  sqlite.close()
}
