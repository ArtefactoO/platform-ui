import { useId, type ReactNode } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { AppSwitcher, type AppSwitcherItem } from './app-switcher'

export interface SessionStatePageProps {
  kind?: 'expired' | 'logged-out' | 'forbidden' | 'checking'
  appName: string
  brandIcon?: ReactNode
  apps?: readonly AppSwitcherItem[]
  title?: string
  description?: ReactNode
  primaryAction: ReactNode
  secondaryAction?: ReactNode
  languageControl?: ReactNode
  meta?: ReactNode
}

const stateCopy = {
  expired: ['sessionExpired', 'sessionExpiredDescription'],
  'logged-out': ['sessionLoggedOut', 'sessionLoggedOutDescription'],
  forbidden: ['sessionForbidden', 'sessionForbiddenDescription'],
  checking: ['sessionChecking', 'sessionCheckingDescription'],
} as const

export function SessionStatePage({
  kind = 'expired', appName, brandIcon, apps, title, description, primaryAction, secondaryAction, languageControl, meta,
}: SessionStatePageProps) {
  const { t } = useUIStrings()
  const titleId = useId()
  const [heading, details] = stateCopy[kind]

  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr_auto] bg-bg px-4 py-4 text-text sm:px-8 sm:py-6">
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        {apps && apps.length > 0 ? (
          <AppSwitcher apps={apps} variant="header" brandIcon={brandIcon} brandTitle={appName} />
        ) : (
          <div className="flex min-w-0 items-center gap-2 text-sm font-semibold [overflow-wrap:anywhere]">
            {brandIcon != null && <span aria-hidden="true" className="shrink-0 [&>svg]:size-6">{brandIcon}</span>}
            {appName}
          </div>
        )}
        {languageControl}
      </header>
      <main aria-labelledby={titleId} className="grid place-items-center py-8">
        <div className="w-full max-w-md rounded-xl border border-line bg-panel p-5 [overflow-wrap:anywhere] sm:p-8">
          <div role={kind === 'checking' ? 'status' : undefined}>
            <h1 id={titleId} className="text-xl font-semibold text-text sm:text-2xl">{title ?? t(heading)}</h1>
            <div className="mt-2 text-sm leading-relaxed text-muted">{description ?? t(details)}</div>
          </div>
          {(primaryAction != null || secondaryAction != null) && (
            <div className="mt-5 flex flex-wrap items-center gap-2">{primaryAction}{secondaryAction}</div>
          )}
        </div>
      </main>
      {meta != null && <footer className="text-xs text-muted [overflow-wrap:anywhere]">{meta}</footer>}
    </div>
  )
}
