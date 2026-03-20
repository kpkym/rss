'use client'

import type { Feed } from '@/lib/types'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import { memo } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface SortableFeedItemProps {
  feed: Feed
  isSelected: boolean
  unreadCount: number
  onSelect: () => void
}

// Memoized UnreadBadge to prevent unnecessary re-renders
const UnreadBadge = memo(({ count }: { count: number }) => {
  if (count === 0)
    return null
  return (
    <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-medium text-primary-foreground">
      {count > 99 ? '99+' : count}
    </span>
  )
})

// Rule: rerender-memo - Memoize components that re-render frequently
export const SortableFeedItem = memo(({ feed, isSelected, unreadCount, onSelect }: SortableFeedItemProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: feed.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'flex items-center gap-1 mb-1',
        isDragging && 'opacity-50',
      )}
    >
      <button
        className="cursor-grab touch-none p-1 text-muted-foreground hover:text-foreground"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <Button
        variant={isSelected ? 'secondary' : 'ghost'}
        className={cn(
          'flex-1 justify-start',
          isSelected && 'bg-secondary',
        )}
        onClick={onSelect}
      >
        <span className="truncate">{feed.name}</span>
        <UnreadBadge count={unreadCount} />
      </Button>
    </div>
  )
})
