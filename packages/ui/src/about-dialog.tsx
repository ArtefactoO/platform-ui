import { useEffect, useId, useState, type ReactNode } from 'react'
import { useUILanguage, useUILanguageControl, useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { dateFormatter, type LanguageCode } from '@sintezza/platform-ui-core/messages'
import { Button } from './button'
import { Dialog } from './dialog'
import { Spinner } from './spinner'

export interface AboutDialogEntry {
  id: string
  /** Calendar date in YYYY-MM-DD format. */
  date: string
  text: string
  version?: string
}

export type AboutReleaseNoteSource = {
  id: string
  date: string
  version?: string
  uz?: string | readonly string[]
} & (
  | { ru: string; en: string }
  | { ru: readonly string[]; en: readonly string[] }
)

export interface AboutDialogProps {
  open: boolean
  onClose: () => void
  title?: string
  appName: string
  version?: string
  buildSha?: string
  commitUrlPrefix?: string
  entries?: readonly AboutDialogEntry[]
  /** Use a stable callback to share the load across dialog instances and opens. */
  loadEntries?: () => Promise<readonly AboutReleaseNoteSource[]>
  language?: LanguageCode
  loading?: boolean
  error?: ReactNode
  emptyMessage?: ReactNode
}

export function normalizeBuildSha(value?: string): string | undefined {
  const sha = value?.trim()
  return sha && /^[0-9a-f]{40}$/i.test(sha) ? sha : undefined
}

export function normalizeCommitUrlPrefix(value?: string): string | undefined {
  const prefix = value?.trim()
  if (!prefix || !/^https:\/\/[^/@?#]+(?:[/?#]|$)/i.test(prefix) || /[?#\\]/.test(prefix)) return undefined
  try {
    const url = new URL(prefix)
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href
  } catch {
    return undefined
  }
}

type ReleaseNotesLoader = NonNullable<AboutDialogProps['loadEntries']>
type ReleaseNotesState = {
  loader: ReleaseNotesLoader
  entries: readonly AboutReleaseNoteSource[] | null
}

const releaseNotesCache = new WeakMap<ReleaseNotesLoader, ReturnType<ReleaseNotesLoader>>()

function getReleaseNotes(load: ReleaseNotesLoader) {
  const cached = releaseNotesCache.get(load)
  if (cached) return cached
  const promise = Promise.resolve().then(load).catch(error => {
    releaseNotesCache.delete(load)
    throw error
  })
  releaseNotesCache.set(load, promise)
  return promise
}

export function AboutDialog({
  open, onClose, title, appName, version, buildSha, commitUrlPrefix,
  entries, loadEntries, language, loading, error, emptyMessage,
}: AboutDialogProps) {
  const { t } = useUIStrings()
  const currentLanguage = useUILanguage<LanguageCode>()
  const control = useUILanguageControl<LanguageCode>()
  const notesLanguage = language ?? currentLanguage
  const headingId = useId()
  const [loaded, setLoaded] = useState<ReleaseNotesState>()
  const [attempt, setAttempt] = useState(0)
  const result = loaded?.loader === loadEntries ? loaded : undefined

  useEffect(() => {
    if (!open || !loadEntries) return
    let current = true
    void getReleaseNotes(loadEntries).then(
      entries => { if (current) setLoaded({ loader: loadEntries, entries }) },
      () => { if (current) setLoaded({ loader: loadEntries, entries: null }) },
    )
    return () => { current = false }
  }, [open, loadEntries, attempt])

  const notes = result?.entries?.flatMap(({ id, date, version, ...translations }) => {
    const variants: Partial<Record<LanguageCode, string | readonly string[]>> = translations
    const at = (language: LanguageCode | undefined) => language && Object.hasOwn(variants, language) ? variants[language] : undefined
    const text = at(notesLanguage) ?? at(control?.fallbackLanguage) ?? translations.en
    if (typeof text === 'string') return [{ id, date, version, text }]
    return text.map((line, index) => ({ id: id + '-' + index, date, version, text: line }))
  }) ?? entries ?? []
  const groups = new Map<string, { date: string; version?: string; entries: AboutDialogEntry[] }>()
  for (const entry of notes) {
    const key = JSON.stringify([entry.date, entry.version])
    const group = groups.get(key)
    if (group === undefined) groups.set(key, { date: entry.date, version: entry.version, entries: [entry] })
    else group.entries.push(entry)
  }
  const sortedGroups = [...groups].sort(([, left], [, right]) => right.date.localeCompare(left.date))
  const format = dateFormatter(notesLanguage, { dateStyle: 'medium', timeZone: 'UTC' }, control?.locales)
  // Preserve abbreviated commit IDs for callers passing already formatted entries.
  const sha = loadEntries ? normalizeBuildSha(buildSha) : buildSha
  const prefix = normalizeCommitUrlPrefix(commitUrlPrefix)
  const commit = prefix && sha && /^[0-9a-f]{7,64}$/i.test(sha) ? prefix + sha : undefined
  const shortSha = sha?.slice(0, 8)
  const loadFailed = loadEntries && result?.entries === null
  const pending = loading || (loadEntries && result === undefined)

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title ?? t('about')}
      footer={<div className="flex justify-end"><Button variant="outline" onClick={onClose}>{t('close')}</Button></div>}
    >
      <h2 className="text-base font-semibold text-text [overflow-wrap:anywhere]">{appName}</h2>
      {(version || shortSha) && (
        <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {version && <div className="flex flex-wrap items-baseline gap-x-2">
            <dt className="text-muted">{t('aboutVersion')}</dt><dd className="text-text [overflow-wrap:anywhere]">{version}</dd>
          </div>}
          {shortSha && <div className="flex flex-wrap items-baseline gap-x-2">
            <dt className="text-muted">{t('aboutBuild')}</dt>
            <dd>
              {commit ? (
                <a
                  className="ui-touch-target inline-flex items-center rounded font-mono text-accent-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  href={commit}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t('aboutBuildCommit', { sha: shortSha ?? '' })}
                >{shortSha}</a>
              ) : <code className="text-text">{shortSha}</code>}
            </dd>
          </div>}
        </dl>
      )}
      <section aria-labelledby={headingId} className="mt-4 space-y-3 border-t border-line pt-3">
        <h2 id={headingId} className="text-sm font-semibold text-text">{t('releaseNotes')}</h2>
        {pending ? (
          <p role="status" className="flex items-center gap-2 text-sm text-muted"><Spinner />{t('loading')}</p>
        ) : error != null ? (
          <div role="alert" className="text-sm text-[var(--danger-text)] [overflow-wrap:anywhere]">{error}</div>
        ) : loadFailed ? (
          <div className="space-y-2">
            <p role="alert" className="text-sm text-[var(--danger-text)]">{t('releaseNotesLoadFailed')}</p>
            <Button size="sm" variant="outline" onClick={() => {
              setLoaded(undefined)
              setAttempt(value => value + 1)
            }}>{t('retry')}</Button>
          </div>
        ) : sortedGroups.length === 0 ? (
          <div className="text-sm text-muted">{emptyMessage ?? t('releaseNotesEmpty')}</div>
        ) : (
          <div lang={notesLanguage} className="divide-y divide-line">
            {sortedGroups.map(([key, { date, version, entries }]) => {
              const timestamp = Date.parse(date)
              return (
                <div key={key} className="space-y-1.5 py-3 first:pt-0 last:pb-0">
                  <h3 className="text-xs font-medium tabular-nums text-muted">
                    <time dateTime={date}>{Number.isFinite(timestamp) ? format.format(timestamp) : date}</time>
                    {version && <span className="[overflow-wrap:anywhere]">{' · '}{version}</span>}
                  </h3>
                  <ul className="list-disc space-y-1 pl-4 text-sm leading-relaxed text-text marker:text-muted">
                    {entries.map(entry => <li key={entry.id} className="[overflow-wrap:anywhere]">{entry.text}</li>)}
                  </ul>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </Dialog>
  )
}
