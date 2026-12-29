import { useId, type MouseEvent, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { cn } from './cn'
import { motionTransition, useReducedMotion } from './motion'

export interface SidebarNavItem {
  id: string
  label: ReactNode
  href: string
  icon?: ReactNode
  trailing?: ReactNode
  ariaDescription?: string
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void
}

export interface SidebarNavGroup {
  id: string
  label?: ReactNode
  items: readonly SidebarNavItem[]
}

export interface SidebarNavProps {
  items?: readonly SidebarNavItem[]
  groups?: readonly SidebarNavGroup[]
  activeId?: string
  label?: string
  className?: string
}

export function SidebarNav({ items = [], groups, activeId, label, className }: SidebarNavProps) {
  const { t } = useUIStrings()
  const marker = useId()
  const reducedMotion = useReducedMotion()
  const listProps = { activeId, marker: reducedMotion ? undefined : marker }
  return (
    <nav aria-label={label ?? t('navigation')} className={className}>
      {groups ? <div className="space-y-3">
        {groups.map((group, index) => {
          const labelId = group.label != null ? marker + '-group-' + index : undefined
          return (
            <div key={group.id} role="group" aria-labelledby={labelId}>
              {labelId && <div id={labelId} className="mb-1 px-3 text-xs font-medium text-muted">{group.label}</div>}
              <NavList items={group.items} {...listProps} />
            </div>
          )
        })}
      </div> : <NavList items={items} {...listProps} />}
    </nav>
  )
}

export function MobileBottomNav({ items, activeId, label }: {
  items: readonly SidebarNavItem[]
  activeId?: string
  label?: string
}) {
  const { t } = useUIStrings()
  return (
    <nav aria-label={label ?? t('navigation')} data-slot="mobile-bottom-nav"
      className="fixed inset-x-0 bottom-0 z-[35] h-(--ui-bottom-nav-height) border-t border-line bg-panel px-2 pb-[env(safe-area-inset-bottom)] lg:hidden">
      <NavList items={items} activeId={activeId} mobile />
    </nav>
  )
}

function NavList({ items, activeId, marker, mobile }: {
  items: readonly SidebarNavItem[]
  activeId?: string
  marker?: string
  mobile?: boolean
}) {
  return (
    <ul className={mobile ? 'flex h-full gap-1 overflow-x-auto py-1' : 'space-y-1'}>
      {items.map(({ id, label, href, icon, trailing, ariaDescription, onClick }) => {
        const active = id === activeId
        const content = <>
          {icon != null && <span aria-hidden="true" className="shrink-0 [&>svg]:size-4">{icon}</span>}
          <span className={mobile ? 'line-clamp-2 min-w-0 leading-3 [overflow-wrap:anywhere]' : 'min-w-0 [overflow-wrap:anywhere]'}>{label}</span>
        </>
        return (
          <li key={id} className={mobile ? 'min-w-14 flex-1' : undefined}>
            <a href={href} onClick={onClick} aria-current={active ? 'page' : undefined} aria-description={ariaDescription}
              className={cn(
                'ui-touch-target relative isolate flex min-w-0 items-center rounded-md focus-visible:outline-2 focus-visible:outline-focus',
                mobile
                  ? 'h-full justify-center gap-1 px-1 text-center text-xs focus-visible:-outline-offset-2'
                  : 'min-h-9 gap-2 px-3 py-1.5 text-sm focus-visible:outline-offset-2',
                active ? 'font-medium text-accent-text' : 'text-muted hover:bg-hover hover:text-text',
              )}>
              {active && <motion.span
                aria-hidden="true"
                data-slot="sidebar-nav-active"
                layoutId={marker}
                transition={motionTransition('layout', !marker)}
                className="pointer-events-none absolute inset-0 -z-10 rounded-md border border-[color:var(--selection-outline)] bg-selected"
              />}
              {mobile ? <span className="flex min-w-0 flex-col items-center gap-0.5">{content}</span> : content}
              {trailing != null && <span className="ml-auto shrink-0 tabular-nums">{trailing}</span>}
            </a>
          </li>
        )
      })}
    </ul>
  )
}
