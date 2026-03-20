# RSS Reader

A local-first RSS reader with multi-profile support, optional AI analysis, and drag-and-drop feed organization.

Built with Next.js 16 (App Router), React 19, SQLite (better-sqlite3 + drizzle-orm), and Tailwind CSS 4.

## Features

- **Multi-profile feeds** - Separate feed collections per profile (e.g., finance vs. general)
- **Three-panel layout** - Sidebar, article list, article reader
- **Drag-and-drop** - Reorder feeds and groups via @dnd-kit
- **AI analysis** - Optional per-profile AI integration with sentiment extraction
- **Background sync** - Configurable auto-refresh interval per profile
- **Dark mode** - Light/dark theme via next-themes
- **Date filtering** - Filter articles by publication date
- **Batch operations** - Multi-select for batch AI analysis, mark-all-as-read

## Getting Started

```bash
pnpm install
pnpm db:update   # Run database migrations
pnpm dev         # Start dev server on port 3135
```

Open http://localhost:3135 in your browser.

### Environment Variables

Copy `.env.example` to `.env`:

```bash
# AI analysis service (optional - AI features disabled if not set)
AI_SERVICE_URL=http://localhost:3000/chat
AI_TIMEOUT=30000
```

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start dev server (port 3135, TLS rejection disabled) |
| `pnpm build` | Production build |
| `pnpm start` | Start production server |
| `pnpm lint` | Run ESLint |
| `pnpm lint:fix` | Auto-fix linting issues |
| `pnpm db:update` | Generate and run Drizzle migrations |
| `pnpm db:studio` | Open Drizzle Studio |
| `pnpm seed` | Seed database with default profiles |

## Architecture

### Database

SQLite with four tables: `profiles`, `feed_groups`, `feeds`, `articles`. Articles are indexed across 9 indices for fast filtering by feed, read status, favorites, and date.

### API Routes

| Route | Methods | Purpose |
|-------|---------|---------|
| `/api/profiles` | GET, POST | List/create profiles |
| `/api/profiles/[key]` | PUT, DELETE | Update/delete profile (cascade) |
| `/api/feed-groups` | GET, POST, PUT, DELETE | Manage feed groups |
| `/api/feeds` | GET, PUT, POST, DELETE | Fetch/reorder/create/delete feeds |
| `/api/feeds/sort` | PUT | Update group sort order |
| `/api/sync` | POST | Sync RSS feeds to database |
| `/api/articles` | GET | Fetch articles (filters: feedId, favorites, unread, date) |
| `/api/articles/read` | POST | Mark article(s) as read |
| `/api/articles/read-all` | POST | Mark all matching articles as read |
| `/api/articles/favorite` | POST | Toggle favorite status |
| `/api/articles/unread` | GET | Unread counts by feed |
| `/api/articles/analyze` | GET, POST, DELETE | AI analysis (single/batch/cancel) |
| `/api/health` | GET | Database health check |

### Tech Stack

- **Framework**: Next.js 16, React 19
- **Database**: better-sqlite3, drizzle-orm
- **UI**: Radix UI, Tailwind CSS 4, lucide-react
- **Drag & Drop**: @dnd-kit
- **RSS**: rss-parser
- **Validation**: zod
- **Sanitization**: dompurify
