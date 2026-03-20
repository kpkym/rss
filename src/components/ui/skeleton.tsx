import * as React from 'react'

import { cn } from '@/lib/utils'

function Skeleton({ ref, className, ...props }: React.HTMLAttributes<HTMLDivElement> & { ref?: React.RefObject<HTMLDivElement | null> }) {
  return (
    <div
      ref={ref}
      className={cn('animate-pulse rounded-md bg-primary/10', className)}
      {...props}
    />
  )
}
Skeleton.displayName = 'Skeleton'

export { Skeleton }
