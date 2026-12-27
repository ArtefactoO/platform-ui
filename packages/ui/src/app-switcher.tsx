import { useState, type ReactNode } from 'react'
import { useUIStrings } from '@artefactoo/platform-ui-core/i18n'
import { Button } from './button'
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
  syncHint?: ReactNode
  onSelect?: (app: AppSwitcherItem) => void
  className?: string
}

export function AppSwitcher({ apps, currentAppId, label, syncHint, onSelect, className }: AppSwitcherProps) {
  const { t } = useUIStrings()
  const [open, setOpen] = useState(false)
  const title = label ?? t('applications')
  const active = apps.find((app) => currentAppId === undefined ? app.current : app.id === currentAppId)

  if (!apps.length) return null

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
          className={className}
          aria-label={active ? `${title}, ${active.name}` : title}
          data-slot="app-switcher-trigger"
        >
          {active?.icon && <span aria-hidden="true" className="shrink-0 [&>svg]:size-4">{active.icon}</span>}
          <span className="truncate">{active?.name ?? title}</span>
          <ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-muted" />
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
                {app.icon && <span aria-hidden="true" className="shrink-0 text-muted [&>svg]:size-4">{app.icon}</span>}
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
