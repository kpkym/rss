import { sql } from 'drizzle-orm'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const profiles = sqliteTable('profiles', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  key: text('key').notNull().unique(),
  sort: integer('sort').notNull(),
  fetchInterval: integer('fetch_interval').notNull().default(10),
  aiEnabled: integer('ai_enabled').default(0),
  aiSystemPrompt: text('ai_system_prompt'),
})

export const feedGroups = sqliteTable('feed_groups', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  profileKey: text('profile_key').notNull().references(() => profiles.key, { onDelete: 'cascade' }),
  sort: integer('sort').notNull(),
})

export const feeds = sqliteTable('feeds', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  groupId: integer('group_id').notNull().references(() => feedGroups.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  url: text('url').notNull(),
  sort: integer('sort').notNull(),
})

export const articles = sqliteTable('articles', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  link: text('link'),
  pubDate: text('pub_date'),
  content: text('content'),
  contentSnippet: text('content_snippet'),
  feedId: integer('feed_id').notNull().references(() => feeds.id, { onDelete: 'cascade' }),
  isRead: integer('is_read').default(0),
  isFavorite: integer('is_favorite').default(0),
  aiAnalysis: text('ai_analysis'),
  sentiment: text('sentiment'),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`),
}, table => [
  index('idx_articles_feed_id').on(table.feedId),
  index('idx_articles_pub_date').on(table.pubDate),
  index('idx_articles_is_read').on(table.isRead),
  index('idx_articles_is_favorite').on(table.isFavorite),
  index('idx_articles_feed_read').on(table.feedId, table.isRead),
  index('idx_articles_read_date').on(table.isRead, table.pubDate),
  index('idx_articles_created_at').on(table.createdAt),
  index('idx_articles_favorite_date').on(table.isFavorite, table.pubDate),
  index('idx_articles_feed_unread_date').on(table.feedId, table.isRead, table.pubDate),
])
