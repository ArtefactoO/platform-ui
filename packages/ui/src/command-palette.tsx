import { Command } from 'cmdk'
import { Slot } from 'radix-ui'
import type { AppSwitcherItem } from './app-switcher'
import { Fragment, isValidElement, useCallback, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Button } from './button'
import { Dialog } from './dialog'
import { Search } from './icons'
import { SidebarSearchTrigger } from './sidebar-search-trigger'
import { motionTransition, useReducedMotion } from './motion'
import { Kbd } from './kbd'
import { useHotkeys, type HotkeyBindings } from './use-hotkeys'

export interface PaletteCommand {
  id: string
  label: string
  keywords?: string[]
  group?: string
  icon?: ReactNode
  description?: string
  shortcut?: string
  disabled?: boolean
  onSelect: () => void
}

export interface CommandPaletteProps {
  commands: readonly PaletteCommand[]
  apps?: readonly AppSwitcherItem[]
  open?: boolean
  onOpenChange?: (open: boolean) => void
  trigger?: ReactNode | null
  triggerVariant?: 'default' | 'sidebar-search'
  triggerLabel?: string
  loading?: boolean
  error?: ReactNode
  onRetry?: () => void
  label?: string
  placeholder?: string
  shortcut?: string | false
  helpShortcut?: string | false
  extraShortcuts?: readonly { keys: string; label: ReactNode }[]
}

export function CommandPalette({
  commands,
  apps,
  open: controlledOpen,
  onOpenChange,
  trigger,
  triggerVariant = 'default',
  triggerLabel,
  loading = false,
  error,
  onRetry,
  label,
  placeholder,
  shortcut = '$mod+k',
  helpShortcut = '?',
  extraShortcuts = [],
}: CommandPaletteProps) {
  const { t } = useUIStrings()
  const title = label ?? t('commands')
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const open = controlledOpen ?? uncontrolledOpen
  const changeOpen = useCallback((next: boolean) => {
    if (controlledOpen === undefined) setUncontrolledOpen(next)
    onOpenChange?.(next)
  }, [controlledOpen, onOpenChange])
  const inputRef = useRef<HTMLInputElement>(null)
  const selectionId = useId()
  const reducedMotion = useReducedMotion()
  const [selected, setSelected] = useState('')

  const bindings = useMemo(() => {
    const handlers: Record<string, HotkeyBindings[string]> = {}
    if (shortcut) {
      handlers[shortcut] = (event) => {
        event.preventDefault()
        changeOpen(true)
      }
    }
    if (helpShortcut && helpShortcut !== shortcut) {
      const showShortcuts = (event: KeyboardEvent) => {
        event.preventDefault()
        setHelpOpen(true)
      }
      handlers[helpShortcut] = showShortcuts
      if (helpShortcut === '?' && shortcut !== 'Shift+?') handlers['Shift+?'] = showShortcuts
    }
    return handlers
  }, [shortcut, helpShortcut, changeOpen])
  useHotkeys(bindings, { enabled: !open && !helpOpen })

  const applications = t('applications')
  const groups = useMemo(() => {
    const grouped = new Map<string | undefined, PaletteCommand[]>()
    const appCommands = apps?.map((app): PaletteCommand => ({
      id: `app:${app.id}`,
      label: app.name,
      description: app.description,
      icon: app.icon,
      group: applications,
      onSelect: () => {
        try {
          const href = new URL(app.href, document.baseURI)
          if (href.protocol === 'https:' || href.protocol === 'http:') window.location.assign(href.href)
        } catch {
          return
        }
      },
    }))
    for (const command of [...commands, ...(appCommands ?? [])]) {
      const group = command.group || undefined
      const entries = grouped.get(group)
      if (entries) entries.push(command)
      else grouped.set(group, [command])
    }
    return grouped
  }, [commands, apps, applications])

  const renderCommand = (command: PaletteCommand) => (
    <Command.Item
      key={command.id}
      value={command.id}
      keywords={[command.label, command.description ?? '', ...(command.keywords ?? [])]}
      disabled={command.disabled}
      onSelect={() => { changeOpen(false); command.onSelect() }}
      className="ui-touch-target relative isolate flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-3 py-1 text-sm text-text aria-disabled:cursor-default aria-disabled:text-muted aria-disabled:opacity-70"
    >
      {selected === command.id && (
        <motion.span
          aria-hidden="true"
          layoutId={reducedMotion ? undefined : selectionId}
          transition={motionTransition('layout', reducedMotion)}
          className="pointer-events-none absolute inset-0 -z-10 rounded-md bg-selected"
        />
      )}
      {command.icon != null && <span aria-hidden="true" className="shrink-0 text-muted [&>svg]:size-4">{command.icon}</span>}
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        {command.label}
        {command.description && <span className="block text-xs text-muted">{command.description}</span>}
      </span>
      {command.shortcut && <Kbd className="max-w-[40%] shrink-0 [overflow-wrap:anywhere]">{command.shortcut}</Kbd>}
    </Command.Item>
  )

  const shortcutLabel = (binding: string) => binding.replace('$mod', 'Ctrl/⌘').replace(/\+k\b/g, '+K')
  return (
    <>
      {trigger === undefined ? (
        triggerVariant === 'sidebar-search'
          ? <SidebarSearchTrigger
              label={triggerLabel ?? label}
              shortcut={shortcut === '$mod+k' ? undefined : shortcut && shortcutLabel(shortcut)}
              aria-keyshortcuts={shortcut === '$mod+k' ? 'Meta+K Control+K' : shortcut || undefined}
              onClick={() => changeOpen(true)}
            />
          : <Button variant="outline" aria-haspopup="dialog" onClick={() => changeOpen(true)}>
              <Search className="size-4" aria-hidden="true" /> {triggerLabel ?? title}
            </Button>
      ) : trigger !== null && (
        isValidElement(trigger) && trigger.type !== Fragment
          ? <Slot.Root aria-haspopup="dialog" onClick={(event) => { if (!event.defaultPrevented) changeOpen(true) }}>{trigger}</Slot.Root>
          : <Button variant="outline" aria-haspopup="dialog" onClick={() => changeOpen(true)}>{trigger}</Button>
      )}
      <Dialog
        open={open}
        onClose={() => changeOpen(false)}
        title={title}
        initialFocusRef={inputRef}
        footer={
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted">
            <span><Kbd>↑↓</Kbd> {t('commandNavigate')}</span>
            <span><Kbd>↵</Kbd> {t('commandChoose')}</span>
            <span><Kbd>Esc</Kbd> {t('close')}</span>
          </div>
        }
      >
        <Command label={title} value={selected} onValueChange={setSelected} className="min-w-0">
          <Command.Input
            ref={inputRef}
            aria-label={placeholder ?? t('search')}
            placeholder={placeholder ?? t('search')}
            className="ui-touch-target mb-2 h-9 w-full rounded-md border border-focus bg-panel2 px-3 text-text placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          />
          {loading && (
            <div role="status" className="space-y-2 px-3 py-2 text-sm text-muted">
              <span>{t('loading')}</span>
              <div aria-hidden="true" className="h-4 w-2/3 rounded bg-panel2 ui-motion-full:animate-[pulse_2s_ease-in-out_2]" />
              <div aria-hidden="true" className="h-4 w-1/2 rounded bg-panel2 ui-motion-full:animate-[pulse_2s_ease-in-out_2]" />
            </div>
          )}
          {error != null && (
            <div
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') event.stopPropagation()
              }}
            >
              <div role="alert" className="min-w-0 text-[var(--danger-text)] [overflow-wrap:anywhere]">{error}</div>
              {onRetry && <Button variant="outline" size="sm" onClick={onRetry}>{t('retry')}</Button>}
            </div>
          )}
          <Command.List aria-busy={loading || undefined} className="max-h-64 overflow-auto">
            {!loading && error == null && <Command.Empty className="px-3 py-2 text-sm text-muted">{t('noMatches')}</Command.Empty>}
            {Array.from(groups, ([group, entries]) => group === undefined
              ? entries.map(renderCommand)
              : (
                <Command.Group key={group} heading={group} className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-muted">
                  {entries.map(renderCommand)}
                </Command.Group>
              ))}
          </Command.List>
        </Command>
      </Dialog>
      <Dialog open={helpOpen && !open} onClose={() => setHelpOpen(false)} title={t('shortcuts')}>
        <dl className="m-0 grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-2">
          {shortcut && <>
            <dt>{title}</dt><dd className="m-0"><Kbd>{shortcutLabel(shortcut)}</Kbd></dd>
          </>}
          {helpShortcut && <>
            <dt>{t('shortcuts')}</dt><dd className="m-0"><Kbd>{shortcutLabel(helpShortcut)}</Kbd></dd>
          </>}
          {extraShortcuts.map(({ keys, label: description }) => (
            <div key={keys} className="contents">
              <dt>{description}</dt><dd className="m-0"><Kbd>{keys}</Kbd></dd>
            </div>
          ))}
        </dl>
      </Dialog>
    </>
  )
}
