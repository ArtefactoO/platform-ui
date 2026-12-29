import type { ReactNode } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { cn } from './cn'
import { CopyButton } from './copy-button'

interface CodeSurfaceProps {
  title?: ReactNode
  copyable?: boolean
  maxHeight?: number | string
  className?: string
}

export interface CodeBlockProps extends CodeSurfaceProps {
  code: string
  language?: 'json' | 'yaml' | 'plain'
  lineNumbers?: boolean
}

export interface DiffLine {
  type: 'context' | 'add' | 'remove' | 'change' | 'meta'
  content: string
  oldLine?: number
  newLine?: number
}

export type DiffBlockProps = CodeSurfaceProps & (
  | { diff: string; lines?: never }
  | { lines: readonly DiffLine[]; diff?: never }
)

const LINE_NUMBER = 'shrink-0 select-none px-2 text-right tabular-nums text-current'
const ROW = 'flex min-h-[1lh] min-w-max whitespace-pre'

function CodeSurface({
  title, copyable = true, maxHeight, className, children, value, label,
}: CodeSurfaceProps & { children: ReactNode; value: string; label: string }) {
  return (
    <div className={cn('min-w-0 overflow-hidden rounded-lg border border-line bg-panel', className)}>
      {(title != null || copyable) && (
        <div className="flex items-center justify-between gap-2 border-b border-line bg-panel2 px-3 py-1 text-sm font-medium text-text">
          {title != null && <span className="min-w-0 [overflow-wrap:anywhere]">{title}</span>}
          {copyable && <CopyButton value={value} className="ml-auto shrink-0" />}
        </div>
      )}
      <pre
        role="region"
        aria-label={label}
        tabIndex={0}
        className="m-0 overflow-auto py-2 font-mono text-xs leading-5 text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        style={{ maxHeight }}
      >
        <code className="block min-w-max">{children}</code>
      </pre>
    </div>
  )
}

const jsonTokens = /(?<key>"(?:\\.|[^"\\])*"(?=\s*:))|(?<string>"(?:\\.|[^"\\])*")|(?<scalar>-?\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b|\b(?:true|false|null)\b)/gi
// Only try a block key after indentation or a list marker. Consume unfinished
// quoted values to the end of the line so escaped quotes are never rescanned.
const yamlTokens = /^(?<prefix>[ \t]*(?:-[ \t]+)?)(?<key>"(?:\\.|[^"\\])*"|'(?:''|[^'])*'|[\w.-](?:[\w .-]*[\w.-])?)(?<separator>[ \t]*:(?=[ \t]|$))|(?:^|(?<=[\s:,[{]))(?<string>"(?:\\.|[^"\\])*(?:"|\\?$)|'(?:''|[^'])*(?:'|$))|(?<comment>(?:^|(?<=\s))#.*)|(?<scalar>(?:^|(?<=[\s,[{]))(?:-?\d+(?:\.\d+)?(?:e[+-]?\d+)?|true|false|null|~)(?=$|[\s,\]}]))/gi

function highlight(line: string, pattern: RegExp): ReactNode {
  let offset = 0
  const parts: ReactNode[] = []
  for (const match of line.matchAll(pattern)) {
    const { key, string, comment, prefix = '', separator = '' } = match.groups ?? {}
    parts.push(line.slice(offset, match.index) + prefix)
    parts.push(
      <span key={match.index} className={key ? 'text-accent-text' : string ? 'text-ok' : comment ? 'text-muted' : 'text-warn'}>
        {key ?? match[0]}
      </span>,
      separator,
    )
    offset = match.index + match[0].length
  }
  parts.push(line.slice(offset))
  return parts
}

export function CodeBlock({ code, language = 'plain', lineNumbers = false, ...props }: CodeBlockProps) {
  const { t } = useUIStrings()
  const pattern = language === 'json' ? jsonTokens : language === 'yaml' ? yamlTokens : null
  const lines = code.split(/\r?\n/)
  const gutter = { width: 'calc(' + String(lines.length).length + 'ch + 1rem)' }
  return (
    <CodeSurface {...props} value={code} label={typeof props.title === 'string' ? props.title : t('codeBlock')}>
      {lines.map((line, index) => (
        <span key={index} className={ROW}>
          {lineNumbers && <span aria-hidden="true" className={cn(LINE_NUMBER, 'text-muted')} style={gutter}>{index + 1}</span>}
          <span className="px-3">{pattern ? highlight(line, pattern) : line}</span>
        </span>
      ))}
    </CodeSurface>
  )
}

const diffPrefix = { add: '+', remove: '-', change: '~', context: ' ', meta: '' }
const diffTone = { add: 'bg-ok-soft text-ok', remove: 'bg-danger-soft text-danger', change: 'bg-info-soft text-info', context: '', meta: 'bg-panel2 text-accent-text' }

export interface ChangeMarkProps {
  kind: 'add' | 'remove' | 'change'
}

export function ChangeMark({ kind }: ChangeMarkProps) {
  const { t } = useUIStrings()
  const labels = { add: 'changeAdded', remove: 'changeRemoved', change: 'changeModified' } as const
  return (
    <span className={cn(
      'relative inline-grid size-4 shrink-0 place-items-center rounded-sm border border-transparent font-mono text-xs leading-none forced-colors:border-[CanvasText]',
      diffTone[kind],
    )}>
      <span className="sr-only">{t(labels[kind])}</span>
      <span aria-hidden="true">{diffPrefix[kind]}</span>
    </span>
  )
}

function parseDiff(diff: string): DiffLine[] {
  let oldLine = 0
  let newLine = 0
  let oldRemaining = 0
  let newRemaining = 0
  const lines = diff.split(/\r?\n/)
  if (lines.at(-1) === '') lines.pop()
  return lines.map(line => {
    const hunk = line.match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/)
    if (hunk) {
      oldLine = Number(hunk[1])
      newLine = Number(hunk[3])
      oldRemaining = Number(hunk[2] ?? 1)
      newRemaining = Number(hunk[4] ?? 1)
      return { type: 'meta', content: line }
    }

    const inHunk = oldRemaining > 0 || newRemaining > 0
    if (line.startsWith('+') && (inHunk || !line.startsWith('+++ '))) {
      newRemaining--
      return { type: 'add', content: line.slice(1), newLine: inHunk ? newLine++ : undefined }
    }
    if (line.startsWith('-') && (inHunk || !line.startsWith('--- '))) {
      oldRemaining--
      return { type: 'remove', content: line.slice(1), oldLine: inHunk ? oldLine++ : undefined }
    }
    if (line.startsWith('~') || line.startsWith(' ')) {
      oldRemaining--
      newRemaining--
      return { type: line.startsWith('~') ? 'change' : 'context', content: line.slice(1), oldLine: inHunk ? oldLine++ : undefined, newLine: inHunk ? newLine++ : undefined }
    }
    return { type: 'meta', content: line }
  })
}

export function DiffBlock({ diff, lines, ...props }: DiffBlockProps) {
  const { t } = useUIStrings()
  const entries = lines ?? parseDiff(diff ?? '')
  const digits = entries.reduce((max, { oldLine, newLine }) =>
    Math.max(max, String(oldLine ?? '').length, String(newLine ?? '').length), 1)
  const gutter = { width: 'calc(' + digits + 'ch + 1rem)' }
  const value = diff ?? entries.map(({ type, content }) => diffPrefix[type] + content).join('\n')
  return (
    <CodeSurface {...props} value={value} label={typeof props.title === 'string' ? props.title : t('diffBlock')}>
      {entries.map(({ type, content, oldLine, newLine }, index) => (
        <span key={index} className={cn(ROW, diffTone[type])}>
          <span aria-hidden="true" className={LINE_NUMBER} style={gutter}>{oldLine}</span>
          <span aria-hidden="true" className={LINE_NUMBER} style={gutter}>{newLine}</span>
          <span className="px-3">{diffPrefix[type]}{content}</span>
        </span>
      ))}
    </CodeSurface>
  )
}
