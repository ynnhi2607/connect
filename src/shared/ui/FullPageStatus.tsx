import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function FullPageStatus({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'error' }) {
  return (
    <div
      className={cn(
        'grid min-h-svh place-items-center bg-[#00070c] px-6 text-center font-display text-2xl',
        tone === 'error' ? 'text-[#f0b8a8]' : 'text-[#e8eeeb]',
      )}
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live="polite"
    >
      {children}
    </div>
  )
}
