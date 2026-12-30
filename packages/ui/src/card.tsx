// Shared panels and stat tiles keep geometry stable while values update.
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { lazy, Suspense, type ReactNode, type Ref } from 'react'
import { Breadcrumbs, type BreadcrumbItem } from './breadcrumbs'
import { IconButton } from './icon-button'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Minus } from './icons'
import { spotlightHandlers } from './spotlight'
import { cn } from './cn'

const AnimatedNumber = /* @__PURE__ */ lazy(() => import('./animated-number').then(({ AnimatedNumber }) => ({ default: AnimatedNumber })))

export interface CardProps {
  children: ReactNode
  className?: string
  title?: ReactNode
  icon?: ReactNode
  action?: ReactNode
  spotlight?: boolean
  padded?: boolean
}

export function Card({
  children, className, title, icon, action, spotlight = false,
  padded = title != null || icon != null || action != null,
}: CardProps) {
  const hasHeader = title != null || icon != null || action != null
  return (
    <div
      className={cn('min-w-0 rounded-[14px] border border-line bg-panel shadow-[var(--highlight-inset)]', spotlight && 'ui-spotlight', className)}
      {...(spotlight ? spotlightHandlers : undefined)}
    >
      {hasHeader && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            {icon != null && (
              <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded bg-accent-soft text-accent-text [&>svg]:size-4">
                {icon}
              </span>
            )}
            {title != null && <h2 className="min-w-0 text-sm font-semibold text-text [overflow-wrap:anywhere]">{title}</h2>}
          </div>
          {action}
        </div>
      )}
      {padded ? <div className="min-w-0 p-4">{children}</div> : children}
    </div>
  )
}

export interface PageSurfaceHeaderProps {
  title: ReactNode
  icon?: ReactNode
  breadcrumbs?: ReactNode | readonly BreadcrumbItem[]
  description?: ReactNode
  actions?: ReactNode
  ambient?: boolean
  variant?: 'surface' | 'plain'
  back?: { label: string; onClick: () => void } | ReactNode
  headingRef?: Ref<HTMLHeadingElement>
  className?: string
}

/**
 * Shared header for full-page product surfaces. The larger shell owns the
 * 14px radius; controls and marks keep the compact 8px interaction radius.
 */
export function PageSurfaceHeader({
  title,
  icon,
  breadcrumbs,
  description,
  actions,
  ambient = true,
  variant = 'surface',
  back,
  headingRef,
  className,
}: PageSurfaceHeaderProps) {
  return (
    <header
      className={cn(
        'flex flex-wrap items-center justify-between gap-3',
        variant === 'surface' ? 'min-h-14 border-b border-line bg-panel2/45 px-4 py-3' : 'px-0 py-0',
        breadcrumbs != null && 'gap-y-2',
        variant === 'surface' && ambient && 'ui-header-ambient',
        className,
      )}
    >
      {breadcrumbs != null && (
        <div className="min-w-0 basis-full">
          {isBreadcrumbList(breadcrumbs) ? <Breadcrumbs items={breadcrumbs} /> : breadcrumbs}
        </div>
      )}
      <div className="flex min-w-0 items-center gap-2.5">
        {back != null && typeof back === 'object' && 'label' in back && 'onClick' in back
          ? <IconButton compact label={back.label} onClick={back.onClick} icon={<ArrowLeft aria-hidden="true" className="size-4" />} />
          : back}
        {icon != null && (
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-accent-ink shadow-[var(--highlight-inset)]">
            {icon}
          </span>
        )}
        <span className="min-w-0">
          <h1 ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="text-sm font-semibold text-text focus:outline-none [overflow-wrap:anywhere]">{title}</h1>
          {description !== undefined && (
            <p className="mt-0.5 text-xs text-muted">{description}</p>
          )}
        </span>
      </div>
      {actions !== undefined && (
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
          {actions}
        </div>
      )}
    </header>
  )
}

function isBreadcrumbList(value: PageSurfaceHeaderProps['breadcrumbs']): value is readonly BreadcrumbItem[] {
  return Array.isArray(value) && value.every(item => item && typeof item === 'object' && 'label' in item)
}

export type StatTone = 'default' | 'ok' | 'warn' | 'danger' | 'accent'

const STAT_TONE_CLASSES: Record<StatTone, string> = {
  default: 'text-text',
  ok: 'text-ok',
  warn: 'text-warn',
  danger: 'text-danger',
  accent: 'text-accent-text',
}

const STAT_ICON_BACKGROUNDS: Record<StatTone, string> = {
  default: 'bg-panel2',
  ok: 'bg-ok-soft',
  warn: 'bg-warn-soft',
  danger: 'bg-danger-soft',
  accent: 'bg-accent-soft',
}

export interface StatTileProps {
  label: string
  value: number | string | null
  unit?: string
  /** Тон применяется к положительным числам и непустым строкам. */
  tone?: StatTone
  hint?: string
  note?: ReactNode
  icon?: ReactNode
  iconPosition?: 'start' | 'end'
  iconVariant?: 'badge' | 'plain'
  layout?: 'stacked' | 'inline'
  detail?: ReactNode
  interactive?: boolean
  animated?: boolean
  delta?: {
    value: ReactNode
    tone?: 'ok' | 'warn' | 'danger' | 'neutral'
    direction?: 'up' | 'down' | 'flat'
  }
  sparkline?: ReactNode
  spotlight?: boolean
}

const DELTA_ICONS = { up: ArrowUp, down: ArrowDown, flat: Minus }
const DELTA_TONES = {
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
  neutral: 'bg-panel2 text-muted',
}

/** Stat tile with a stable, immediately updated value. */
export function StatTile({
  label,
  value,
  unit,
  tone = 'default',
  hint,
  note,
  icon,
  detail,
  interactive = false,
  iconPosition = interactive ? 'start' : 'end',
  iconVariant = 'badge',
  layout = 'stacked',
  animated = false,
  delta,
  sparkline,
  spotlight = interactive,
}: StatTileProps) {
  const { t, locale } = useUIStrings()
  const hasValue = value !== null && value !== ''
  const applied = (typeof value === 'number' ? value > 0 : hasValue) ? tone : 'default'
  const inline = layout === 'inline'
  const iconAtStart = iconPosition === 'start'
  const DeltaIcon = delta?.direction ? DELTA_ICONS[delta.direction] : null
  const metric = (
    <div className={cn('min-w-0 max-w-full font-semibold tabular-nums [overflow-wrap:anywhere]', inline ? 'text-lg' : 'mt-1 text-2xl', STAT_TONE_CLASSES[applied])}>
      {!hasValue
        ? <span className="text-sm font-normal text-muted" aria-label={t('noCurrentData')}>{t('noData')}</span>
        : typeof value === 'number'
          ? animated ? <Suspense fallback={value.toLocaleString(locale)}><AnimatedNumber value={value} animated /></Suspense> : value.toLocaleString(locale)
          : value}
      {hasValue && unit && <span className="text-sm font-medium">{' '}{unit}</span>}
    </div>
  )
  const heading = (
    <div className={cn(
      'min-w-0 text-xs text-muted',
      inline && 'flex-[1_1_6rem]',
      (inline || icon != null) && 'flex items-center gap-2',
      icon != null && !iconAtStart && 'justify-between',
    )}>
      {icon != null && (
        <span
          aria-hidden="true"
          className={cn(
            'grid shrink-0 place-items-center [&>svg]:size-4',
            !iconAtStart && 'order-1',
            iconVariant === 'badge' ? cn('size-8 rounded-md', STAT_ICON_BACKGROUNDS[applied]) : 'size-4',
            iconVariant === 'plain' && applied === 'default' ? 'text-muted' : STAT_TONE_CLASSES[applied],
          )}
        >
          {icon}
        </span>
      )}
      <span className={cn('min-w-0 [overflow-wrap:anywhere]', inline && 'flex-1')}>{label}</span>
    </div>
  )
  const valueGroup = delta == null && sparkline == null ? metric : (
    <div className={cn('flex min-w-0 max-w-full flex-wrap gap-x-2', inline ? 'items-center justify-end' : 'items-baseline')}>
      {metric}
      {delta && (
        <span className={cn('inline-flex max-w-full items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium tabular-nums [overflow-wrap:anywhere]', DELTA_TONES[delta.tone ?? 'neutral'])}>
          {DeltaIcon && <DeltaIcon className="size-3 shrink-0" aria-hidden="true" />}
          {delta.value}
        </span>
      )}
      {sparkline != null && <div className="ml-auto min-w-0 max-w-full self-center">{sparkline}</div>}
    </div>
  )
  return (
    <div
      className={cn(
        'relative h-full rounded-lg border border-line bg-panel px-4 py-3',
        spotlight && 'ui-spotlight',
        interactive && 'ui-control-feedback hover:border-line-strong hover:bg-hover',
      )}
      title={hint}
      {...(spotlight ? spotlightHandlers : undefined)}
    >
      <div className={cn(interactive && 'pr-6')}>
        <div className={cn(inline && 'flex flex-wrap items-center justify-between gap-x-3 gap-y-1')}>
          {heading}
          {inline ? <div className="ml-auto min-w-0 max-w-full">{valueGroup}</div> : valueGroup}
        </div>
        {detail != null && <div className={cn('mt-1 text-xs text-muted [overflow-wrap:anywhere]', !interactive && 'pr-6')}>{detail}</div>}
        {note !== undefined && <div className={cn('mt-1 text-[11px] text-muted', !interactive && 'pr-6')}>{note}</div>}
      </div>
      {interactive && (
        <ArrowRight
          className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-faint"
          aria-hidden="true"
        />
      )}
    </div>
  )
}
