import { Spinner as HeroSpinner } from '@heroui/react/spinner'
import { cn } from './cn'

export function Spinner({ className }: { className?: string }) {
  return <HeroSpinner size="sm" role={undefined} aria-hidden="true"
    className={cn('inline-flex text-muted ui-motion-reduce:[&_svg]:animate-none', className)} />
}
