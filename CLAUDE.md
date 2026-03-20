# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

```bash
pnpm dev         # Start dev server on port 3135 (TLS rejection disabled for HTTPS feeds)
pnpm build       # Production build
pnpm lint        # Run ESLint
pnpm lint:fix    # Auto-fix linting issues
pnpm db:update   # Generate and run Drizzle migrations
pnpm db:studio   # Open Drizzle Studio
pnpm seed        # Seed database with default profiles
```

## Architecture Overview

Local-first RSS reader built with Next.js 16 (App Router), React 19, and SQLite (better-sqlite3 + drizzle-orm).

### Data Flow

1. **Profiles**: `profiles` table defines feed collections with independent AI and sync settings
2. **Feed hierarchy**: `profiles` → `feed_groups` → `feeds` → `articles`
3. **Sync**: POST `/api/sync` fetches RSS feeds via rss-parser, stores articles in SQLite, triggers auto-analysis for AI-enabled profiles
4. **Scheduler**: `src/lib/scheduler.ts` runs background sync at the minimum fetch interval across all profiles (started via `instrumentation.node.ts`)
5. **Client**: React components fetch data via API routes, maintain local state with custom hooks

### Key Patterns

- **Multi-profile**: URL param `?p={profileKey}` switches between profiles (e.g., `p=f` for finance, `p=k` for general)
- **Drag-and-drop**: @dnd-kit handles feed and group reordering; changes persist to DB via API
- **Optimistic updates**: UI updates immediately, reverts on API failure
- **Auto-sync**: Configurable interval per profile (default 10min)
- **AI analysis**: External AI service via `AI_SERVICE_URL` env var; per-profile system prompts and enable/disable
- **Batch analysis**: Multi-select mode with exponential backoff polling (2s → 10s)

### Database Schema

Four tables in `src/db/schema.ts`:
- **profiles** - key, sort, fetchInterval, aiEnabled, aiSystemPrompt
- **feed_groups** - name, profileKey, sort
- **feeds** - groupId (FK), name, url, sort
- **articles** - id (hash of link+feedId), title, link, pubDate, content, feedId (FK), isRead, isFavorite, aiAnalysis, sentiment

Articles have 9 indices for fast filtering by feed, read status, favorites, and date combinations.

### API Endpoints

| Endpoint | Methods | Purpose |
|----------|---------|---------|
| `/api/profiles` | GET, POST | List/create profiles |
| `/api/profiles/[key]` | PUT, DELETE | Update/delete profile (cascade) |
| `/api/feed-groups` | GET, POST, PUT, DELETE | Manage feed groups |
| `/api/feeds` | GET, PUT, POST, DELETE | Fetch/reorder/create/delete feeds |
| `/api/feeds/sort` | PUT | Update group sort order |
| `/api/sync` | POST | Sync RSS feeds to database |
| `/api/articles` | GET | Fetch articles (feedId, favorites, unread, date filters) |
| `/api/articles/read` | POST | Mark article(s) as read |
| `/api/articles/read-all` | POST | Mark all matching articles as read |
| `/api/articles/favorite` | POST | Toggle favorite status |
| `/api/articles/unread` | GET | Unread counts by feed |
| `/api/articles/analyze` | GET, POST, DELETE | AI analysis: single, batch, status poll, cancel |
| `/api/health` | GET | Database health check |

### UI Components

Three-panel layout: Sidebar → ArticleList → ArticleReader

- **Sidebar** (`src/components/Sidebar.tsx`) - Profile switcher, feed groups with drag-drop, filter modes (all/favorites/unread), date picker, theme toggle
- **ArticleList** (`src/components/ArticleList.tsx`) - Scrollable list, multi-select for batch analysis, sentiment indicators, infinite scroll
- **ArticleReader** (`src/components/ArticleReader.tsx`) - HTML content with DOMPurify sanitization, AI analysis display, favorite toggle

Uses Radix UI primitives with Tailwind CSS 4 theming (oklch colors, dark mode via next-themes).

### Custom Hooks

- **useArticles** - Article CRUD, pagination (30/page), filtering, unread counts
- **useFeeds** - Feed groups with optimistic drag-drop reordering
- **useBatchAnalysis** - Multi-select mode, batch AI analysis with exponential backoff polling
- **useProfiles** - Profile listing and refresh

### Key Libraries

- `src/lib/sync-service.ts` - RSS fetching with rss-parser (10s timeout)
- `src/lib/ai-analyzer.ts` - External AI service integration, sentiment parsing
- `src/lib/scheduler.ts` - Background sync scheduler
- `src/lib/validation.ts` - Zod schemas for API request validation
- `src/lib/date.ts` - Date formatting utilities
- `src/lib/sentiment.ts` - Parses "market: up/down/neutral" from AI response

### Profile-Specific Behavior

- Profile `f` (finance): AI enabled, shows AI analysis button and sentiment indicators
- Profile `k` (general): AI disabled, no analysis features
- Only AI-enabled profiles show analysis controls and trigger auto-analysis on sync
