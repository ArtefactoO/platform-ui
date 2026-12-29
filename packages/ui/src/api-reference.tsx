import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { useRef, useState } from 'react'
import { Button } from './button'
import { cn } from './cn'
import { CopyButton } from './copy-button'
import { EmptyState } from './empty-state'
import { SearchInput } from './search-input'

export type ApiHttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS' | (string & {})

export interface ApiReferenceEndpoint {
  method: ApiHttpMethod
  path: string
  summary: string
  section?: string
  note?: string
}

export interface ApiReferenceProps {
  endpoints: readonly ApiReferenceEndpoint[]
  /** Sections omitted from this list follow in order of first appearance. */
  sectionOrder?: readonly string[]
  /** Display name for endpoints without a section, hidden when it is the only section. */
  defaultSection?: string
  searchable?: boolean
  searchPlaceholder?: string
  copyPrefix?: string
  emptyMessage?: string
  className?: string
}

function methodTone(method: string) {
  switch (method) {
    case 'GET':
    case 'HEAD':
    case 'OPTIONS':
      return 'bg-unmg-soft text-text'
    case 'POST':
      return 'bg-ok-soft text-ok'
    case 'PUT':
    case 'PATCH':
      return 'bg-warn-soft text-warn'
    case 'DELETE':
      return 'bg-danger-soft text-danger'
    default:
      return 'bg-info-soft text-info'
  }
}

export function ApiReference({
  endpoints, sectionOrder, defaultSection = '', searchable = true, searchPlaceholder,
  copyPrefix = '', emptyMessage, className,
}: ApiReferenceProps) {
  const { t } = useUIStrings()
  const [query, setQuery] = useState('')
  const referenceRef = useRef<HTMLDivElement>(null)
  const term = searchable ? query.trim().toLowerCase() : ''
  const sections = new Map<string, Map<string, ApiReferenceEndpoint[]>>()
  const showHeadings = endpoints.some(endpoint => endpoint.section)

  for (const endpoint of endpoints) {
    const { method, path, summary } = endpoint
    const section = endpoint.section || defaultSection
    if (term && ![section, method, path, summary].some(value => value.toLowerCase().includes(term))) continue
    let paths = sections.get(section)
    if (!paths) sections.set(section, paths = new Map())
    const operations = paths.get(path)
    if (operations) operations.push(endpoint)
    else paths.set(path, [endpoint])
  }
  const orderedSections = new Set([...(sectionOrder ?? []), ...sections.keys()])

  return (
    <div ref={referenceRef} className={cn('min-w-0 space-y-5', className)}>
      {searchable && (
        <SearchInput
          value={query}
          onChange={setQuery}
          ariaLabel={t('apiReferenceSearch')}
          placeholder={searchPlaceholder ?? t('apiReferenceSearch')}
        />
      )}
      {sections.size === 0 && (
        <EmptyState
          ambient={false}
          title={emptyMessage ?? t('apiReferenceEmpty')}
          action={term ? (
            <Button variant="outline" size="sm" onClick={() => {
              setQuery('')
              referenceRef.current?.querySelector<HTMLInputElement>('[data-slot="search-input"]')?.focus()
            }}>{t('clearSearch')}</Button>
          ) : undefined}
        />
      )}
      {Array.from(orderedSections, section => {
        const paths = sections.get(section)
        if (!paths) return null
        return (
          <section key={section}>
            {showHeadings && section && (
              <h2 className="text-[11px] font-semibold tracking-[0.05em] text-muted uppercase [overflow-wrap:anywhere]">{section}</h2>
            )}
            {Array.from(paths, ([path, operations]) => (
              <div key={path} className="border-b border-line py-2.5 last:border-b-0">
                <div className="flex items-center gap-1">
                  <code className="min-w-0 py-1 font-mono text-[13px] font-medium break-all text-text">{path}</code>
                  <CopyButton compact value={copyPrefix + path} label={t('copyEndpointPath')} className="shrink-0" />
                </div>
                <ul role="list" className="mt-1 space-y-1.5">
                  {operations.map(({ method, summary, note }, index) => {
                    const verb = method.toUpperCase()
                    return (
                      <li key={index} className="flex items-start gap-2.5">
                        <span className={cn(
                          'inline-flex min-h-5 w-14 shrink-0 items-center justify-center rounded px-1 text-center font-mono text-[10px] font-semibold tracking-wider break-all',
                          methodTone(verb),
                        )}>{verb}</span>
                        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 text-[13px] text-muted [overflow-wrap:anywhere]">
                          <span>{summary}</span>
                          {note && <span className="rounded border border-line px-1.5 text-[11px]">{note}</span>}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </section>
        )
      })}
    </div>
  )
}
