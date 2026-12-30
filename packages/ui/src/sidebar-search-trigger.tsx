import { forwardRef, type ComponentPropsWithoutRef, type ReactNode } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { cn } from './cn'
import { Search } from './icons'
import { Kbd } from './kbd'

export interface SidebarSearchTriggerProps extends ComponentPropsWithoutRef<'button'> {
  label?: string
  shortcut?: ReactNode
}

export const SidebarSearchTrigger = forwardRef<HTMLButtonElement, SidebarSearchTriggerProps>(
  function SidebarSearchTrigger({ label, shortcut = '⌘K', className, ...props }, ref) {
    const { t } = useUIStrings()
    return (
      <button
        ref={ref}
        type="button"
        aria-haspopup="dialog"
        aria-keyshortcuts="Meta+K Control+K"
        {...props}
        className={cn(
          'ui-touch-target ui-control-feedback flex min-h-9 w-full cursor-pointer items-center gap-2 rounded-md border border-line bg-panel2/35 px-3 py-1.5 text-left text-sm text-muted hover:border-control hover:bg-hover hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-default disabled:opacity-50',
          className,
        )}
      >
        <Search aria-hidden="true" className="-ms-px size-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate">{label ?? t('searchAndNavigate')}</span>
        {shortcut !== false && shortcut != null && <Kbd aria-hidden="true" className="shrink-0 border-line/70 bg-transparent text-faint shadow-none">{shortcut}</Kbd>}
      </button>
    )
  },
)
