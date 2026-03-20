'use client'

import type { FeedGroup, Profile, UnreadCounts } from '@/lib/types'
import { CalendarIcon, CheckCheck, ChevronDown, RefreshCw, Rss, Settings, Star } from 'lucide-react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { formatDateISO, formatTime } from '@/lib/date'
import { cn } from '@/lib/utils'

// Lazy load Calendar component - only loaded when popover is opened
// Rule: bundle-dynamic-imports - Use next/dynamic for heavy components
const Calendar = dynamic(
  () => import('@/components/ui/calendar').then(mod => mod.Calendar),
  {
    loading: () => <div className="p-3 text-sm text-muted-foreground">Loading...</div>,
    ssr: false,
  },
)

type FilterMode = 'all' | 'favorites' | 'unread'

interface SidebarProps {
  feedGroups: FeedGroup[]
  selectedFeedId: number | null
  onSelectFeedId: (feedId: number | null) => void
  filterMode: FilterMode
  onSelectFilterMode: (mode: FilterMode) => void
  onRefresh?: () => void
  onMarkAllRead?: () => void
  lastSync?: Date | null
  unreadCounts?: UnreadCounts
  favoriteCount?: number
  selectedDate?: Date | null
  onSelectDate?: (date: Date | null) => void
  profiles?: Profile[]
}

function UnreadBadge({ count }: { count: number }) {
  if (count === 0)
    return null
  return (
    <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-medium text-primary-foreground">
      {count > 99 ? '99+' : count}
    </span>
  )
}

export function Sidebar({ feedGroups, selectedFeedId, onSelectFeedId, filterMode, onSelectFilterMode, onRefresh, onMarkAllRead, lastSync, unreadCounts, favoriteCount: _favoriteCount, selectedDate, onSelectDate, profiles }: SidebarProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const currentFolder = searchParams.get('p') || 'f'

  return (
    <div className="flex h-full w-64 flex-col border-r bg-sidebar">
      <div className="flex items-center justify-between border-b p-4">
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className={cn(
                'justify-start text-left font-normal',
                !selectedDate && 'text-muted-foreground',
              )}
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {selectedDate ? formatDateISO(selectedDate) : 'All dates'}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={selectedDate || undefined}
              onSelect={date => onSelectDate?.(date || null)}
            />
            {selectedDate && (
              <div className="border-t p-2">
                <Button
                  variant="ghost"
                  className="w-full"
                  onClick={() => onSelectDate?.(null)}
                >
                  Clear date
                </Button>
              </div>
            )}
          </PopoverContent>
        </Popover>
        <div className="flex items-center gap-1">
          {onMarkAllRead && (
            <Button variant="ghost" size="icon" onClick={onMarkAllRead} title="Mark all as read">
              <CheckCheck className="h-4 w-4" />
            </Button>
          )}
          {onRefresh && (
            <Button variant="ghost" size="icon" onClick={onRefresh} title="Refresh feeds">
              <RefreshCw className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2">
          <Button
            variant={filterMode === 'all' ? 'secondary' : 'ghost'}
            className="w-full justify-start mb-1"
            onClick={() => onSelectFilterMode('all')}
          >
            <Rss className="mr-2 h-4 w-4" />
            All Feeds
            <UnreadBadge count={unreadCounts?.total || 0} />
          </Button>
          <Button
            variant={filterMode === 'favorites' ? 'secondary' : 'ghost'}
            className="w-full justify-start mb-1"
            onClick={() => onSelectFilterMode('favorites')}
          >
            <Star className="mr-2 h-4 w-4" />
            Favorites
          </Button>
          <Button
            variant={filterMode === 'unread' ? 'secondary' : 'ghost'}
            className="w-full justify-start mb-1"
            onClick={() => onSelectFilterMode('unread')}
          >
            <Rss className="mr-2 h-4 w-4" />
            Unread Only
            <UnreadBadge count={unreadCounts?.total || 0} />
          </Button>

          <div className="mt-4">
            <p className="px-3 text-xs font-medium text-muted-foreground mb-2">
              FEEDS
            </p>
            {feedGroups.map(group => (
              <div key={group.id}>
                <div className="flex items-center gap-1 px-2 py-1.5 mt-2 first:mt-0 rounded-md bg-muted/50">
                  <ChevronDown className="h-3 w-3 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground uppercase">{group.name}</span>
                </div>
                {group.feeds.map(feed => (
                  <div key={feed.id} className="flex items-center gap-1 mb-1">
                    <Button
                      variant={selectedFeedId === feed.id ? 'secondary' : 'ghost'}
                      className={cn(
                        'flex-1 justify-start',
                        selectedFeedId === feed.id && 'bg-secondary',
                      )}
                      onClick={() => onSelectFeedId(selectedFeedId === feed.id ? null : feed.id)}
                    >
                      <span className="truncate">{feed.name}</span>
                      <UnreadBadge count={unreadCounts?.byFeed[feed.id] || 0} />
                    </Button>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </ScrollArea>

      <div className="border-t p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {(profiles ?? []).map(profile => (
              <Button
                key={profile.key}
                variant={currentFolder === profile.key ? 'secondary' : 'ghost'}
                size="icon"
                className={cn(
                  'h-8 w-8 text-xs font-bold',
                  currentFolder === profile.key && 'ring-1 ring-primary',
                )}
                onClick={() => router.push(`/?p=${profile.key}`)}
                title={profile.key}
              >
                {profile.key.charAt(0).toUpperCase()}
              </Button>
            ))}
            <Button variant="ghost" size="icon" className="h-8 w-8" asChild title="Settings">
              <Link href="/settings">
                <Settings className="h-4 w-4" />
              </Link>
            </Button>
          </div>
          {lastSync && (
            <span className="text-xs text-muted-foreground">
              {formatTime(lastSync)}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
