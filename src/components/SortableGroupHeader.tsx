'use client'

import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ChevronDown, ChevronRight, GripVertical } from 'lucide-react'
import { memo } from 'react'
import { cn } from '@/lib/utils'

interface SortableGroupHeaderProps {
  groupId: number
  groupName: string
  isCollapsed?: boolean
  onToggleCollapse?: () => void
}

// Rule: rerender-memo - Memoize components that re-render frequently during drag
export const SortableGroupHeader = memo(({
  groupId,
  groupName,
  isCollapsed,
  onToggleCollapse,
}: SortableGroupHeaderProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: groupId })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const displayName = groupName

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'flex items-center gap-1 px-2 py-1.5 mt-2 first:mt-0 rounded-md bg-muted/50',
        isDragging && 'opacity-50 bg-muted',
      )}
    >
      <button
        className="cursor-grab touch-none p-0.5 text-muted-foreground hover:text-foreground"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>
      <button
        className="flex-1 flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        onClick={onToggleCollapse}
      >
        {isCollapsed
          ? (
              <ChevronRight className="h-3 w-3" />
            )
          : (
              <ChevronDown className="h-3 w-3" />
            )}
        <span className="uppercase">{displayName}</span>
      </button>
    </div>
  )
})
