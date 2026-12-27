import { useId, type ReactNode } from 'react'
import { ArrowRight } from './icons'
import { cn } from './cn'

export type ActionTone = 'ok' | 'info' | 'warn' | 'danger'
interface ActionContent {
  id: string
  title: ReactNode
  description?: ReactNode
  icon?: ReactNode
  tone?: ActionTone
}
export type ActionItem = ActionContent & (
  | { href: string; onClick?: never; disabled?: never }
  | { href?: never; onClick: () => void; disabled?: boolean }
)

const iconTone: Record<ActionTone, string> = {
  ok: 'bg-ok-soft text-ok',
  info: 'bg-accent-soft text-accent-text',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
}
const actionClass = 'ui-touch-target ui-control-feedback flex w-full items-center gap-3 px-3 py-2 text-left text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus enabled:hover:bg-hover disabled:opacity-50'

export function ActionList({ items, className }: { items: readonly ActionItem[]; className?: string }) {
  const listId = useId()
  return (
    <ul className={cn('divide-y divide-line', className)}>
      {items.map(({ id, title, description, icon, tone = 'info', href, onClick, disabled }, index) => {
        const titleId = `${listId}-${index}-title`
        const descriptionId = description == null ? undefined : `${listId}-${index}-description`
        const aria = { 'aria-labelledby': titleId, 'aria-describedby': descriptionId }
        const content = <>
          {icon != null && <span aria-hidden="true" className={cn(
            'grid size-8 shrink-0 place-items-center rounded-md [&>svg]:size-4',
            iconTone[tone],
          )}>{icon}</span>}
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
            <span id={titleId} className="block text-sm font-medium">{title}</span>
            {descriptionId && <span id={descriptionId} className="mt-0.5 block text-xs text-muted">{description}</span>}
          </span>
          <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-faint" />
        </>
        return <li key={id}>{href !== undefined
          ? <a {...aria} href={href} className={cn(actionClass, 'hover:bg-hover')}>{content}</a>
          : <button {...aria} type="button" onClick={onClick} disabled={disabled} className={actionClass}>{content}</button>
        }</li>
      })}
    </ul>
  )
}
