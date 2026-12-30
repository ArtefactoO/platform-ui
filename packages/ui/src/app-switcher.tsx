import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Button } from './button'
import { cn } from './cn'
import { Check, ChevronsUpDown } from './icons'
import { Popover } from './popover'

export interface AppSwitcherItem {
  id: string
  name: string
  href: string
  description?: string
  icon?: ReactNode
  badge?: ReactNode
  current?: boolean
}

export interface AppSwitcherProps {
  apps: readonly AppSwitcherItem[]
  currentAppId?: string
  label?: string
  variant?: 'outline' | 'brand' | 'header'
  brandIcon?: ReactNode
  brandTitle?: ReactNode
  wrapTitle?: boolean
  syncHint?: ReactNode
  onSelect?: (app: AppSwitcherItem) => void
  className?: string
}

function hasTitleText(element: Element): boolean {
  if (element.matches('[aria-hidden="true"], [hidden], svg, style, script')) return false

  const { display, visibility } = getComputedStyle(element)
  if (display === 'none') return false

  for (const child of element.childNodes) {
    if (child.nodeType === Node.ELEMENT_NODE && hasTitleText(child as Element)) return true
    if (
      child.nodeType === Node.TEXT_NODE &&
      visibility !== 'hidden' && visibility !== 'collapse' &&
      child.textContent?.trim()
    ) return true
  }
  return false
}

export function AppSwitcher({
  apps, currentAppId, label, variant = 'outline', brandIcon, brandTitle, wrapTitle = false,
  syncHint, onSelect, className,
}: AppSwitcherProps) {
  const { t } = useUIStrings()
  const [open, setOpen] = useState(false)
  const [hasAccessibleTitleText, setHasAccessibleTitleText] = useState(false)
  const titleRef = useRef<HTMLSpanElement>(null)
  const titleId = useId()
  const prefixId = `${titleId}-prefix`
  const hasApps = apps.length > 0
  const hasRichTitle = brandTitle != null && typeof brandTitle !== 'string'
  const title = label ?? t('applications')
  const active = apps.find((app) => currentAppId === undefined ? app.current : app.id === currentAppId)
  const triggerTitle = brandTitle ?? active?.name ?? title
  const accessibleTitle = typeof brandTitle === 'string' ? brandTitle : active?.name
  const labelledBy = hasRichTitle && hasAccessibleTitleText ? `${prefixId} ${titleId}` : undefined
  const triggerIcon = brandIcon ?? active?.icon

  useLayoutEffect(() => {
    const element = titleRef.current
    if (!element) return

    const syncTitle = () => setHasAccessibleTitleText(hasTitleText(element))
    syncTitle()
    const observer = new MutationObserver(syncTitle)
    observer.observe(element, {
      childList: true,
      characterData: true,
      subtree: true,
      attributeFilter: ['aria-hidden', 'class', 'style', 'hidden'],
    })
    // A media query can hide all title text without changing its DOM.
    const view = element.ownerDocument.defaultView
    view?.addEventListener('resize', syncTitle)
    return () => {
      observer.disconnect()
      view?.removeEventListener('resize', syncTitle)
    }
  }, [brandTitle, hasApps])

  if (!hasApps) return null

  return (
    <Popover
      asChild
      open={open}
      onOpenChange={setOpen}
      label={title}
      className="w-72 border-line-strong p-2"
      trigger={
        <Button
          variant="outline"
          size="sm"
          className={cn(
            'min-w-0 max-w-full justify-start',
            variant !== 'outline'
              ? 'h-auto min-h-10 gap-2.5 border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-text hover:border-line hover:bg-hover focus-visible:outline-focus data-[state=open]:border-line-strong data-[state=open]:bg-selected'
              : (wrapTitle || brandIcon != null) && 'h-auto min-h-7 py-1',
            variant !== 'outline' && 'max-sm:gap-1 max-sm:px-1.5',
            className,
          )}
          aria-labelledby={labelledBy}
          aria-label={labelledBy ? undefined : accessibleTitle ? `${title}, ${accessibleTitle}` : title}
          data-slot="app-switcher-trigger"
          data-variant={variant}
        >
          {triggerIcon != null && (
            <span aria-hidden="true" className={cn(
              'inline-flex shrink-0 items-center',
              variant === 'header' ? '[&>svg]:size-6 [&>img]:size-6 [&>img]:object-contain'
                : brandIcon == null && '[&>svg]:size-4',
            )}>
              {triggerIcon}
            </span>
          )}
          <span
            ref={hasRichTitle ? titleRef : undefined}
            id={hasRichTitle ? titleId : undefined}
            className={cn(
              'min-w-0 flex-1 text-left',
              variant !== 'outline' && 'max-[380px]:sr-only',
              wrapTitle ? 'line-clamp-2 whitespace-normal leading-[1.15] [overflow-wrap:anywhere]' : 'truncate',
            )}
          >
            {triggerTitle}
          </span>
          <ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-muted" />
          {labelledBy && <span id={prefixId} className="sr-only">{title},</span>}
        </Button>
      }
      onKeyDown={(event) => {
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
        const links = Array.from(event.currentTarget.querySelectorAll('a'))
        const focused = links.findIndex((link) => link === document.activeElement)
        const last = links.length - 1
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? last
          : event.key === 'ArrowDown' ? (focused + 1) % links.length
          : focused <= 0 ? last : focused - 1
        event.preventDefault()
        links[next]?.focus()
      }}
    >
      <div>
        <p className="px-2 py-1 text-xs font-semibold text-muted">{title}</p>
        <ul className="space-y-0.5">
          {apps.map((app) => (
            <li key={app.id}>
              <a
                href={app.href}
                aria-current={app === active ? 'page' : undefined}
                className="ui-touch-target flex min-h-10 items-center gap-2 rounded-md p-2 text-sm hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus aria-[current=page]:bg-selected"
                onClick={() => { setOpen(false); onSelect?.(app) }}
              >
                {app.icon != null && (
                  <span aria-hidden="true" className="inline-flex size-5 shrink-0 items-center justify-center text-muted [&>img]:size-5 [&>img]:rounded-xs [&>img]:object-contain [&>svg]:size-4">
                    {app.icon}
                  </span>
                )}
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <span className="font-medium">{app.name}</span>
                  {app.description && <span className="block text-xs text-muted">{app.description}</span>}
                </span>
                {app.badge != null && <span className="max-w-[35%] text-xs text-muted [overflow-wrap:anywhere]">{app.badge}</span>}
                {app === active && <Check aria-hidden="true" className="size-4 shrink-0 text-accent-text" />}
              </a>
            </li>
          ))}
        </ul>
        {syncHint != null && <div className="mt-1 border-t border-line px-2 pt-2 pb-1 text-xs text-muted">{syncHint}</div>}
      </div>
    </Popover>
  )
}
