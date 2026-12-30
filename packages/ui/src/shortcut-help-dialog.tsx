import { useContext, useMemo, useState } from 'react'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Dialog } from './dialog'
import { HotkeyEntriesContext, type HotkeyEntry } from './hotkey-registry'
import { Kbd } from './kbd'
import { useHotkeyListener } from './use-hotkeys'

export interface ShortcutHelpDialogProps {
  enableHelpShortcut?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

export function ShortcutHelpDialog({ enableHelpShortcut = true, open, onOpenChange }: ShortcutHelpDialogProps) {
  const { t } = useUIStrings()
  const entries = useContext(HotkeyEntriesContext)
  const [localOpen, setLocalOpen] = useState(false)
  const visible = open ?? localOpen
  const changeOpen = (next: boolean) => {
    if (open === undefined) setLocalOpen(next)
    onOpenChange?.(next)
  }
  useHotkeyListener(event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    // The logical key also covers Shift+Digit7 on Russian layouts.
    const isQuestionMark = event.key === '?' || (event.code === 'Slash' && event.shiftKey)
    if (!isQuestionMark) return
    event.preventDefault()
    changeOpen(true)
  }, { enabled: enableHelpShortcut && !visible })

  const groups = useMemo(() => {
    const result = new Map<string | undefined, HotkeyEntry[]>()
    for (const entry of entries) {
      const group = result.get(entry.group) ?? []
      if (!group.some(item => item.keys === entry.keys && item.description === entry.description)) group.push(entry)
      result.set(entry.group, group)
    }
    return result
  }, [entries])

  return (
    <Dialog open={visible} onClose={() => changeOpen(false)} title={t('shortcutHelp')}>
      {groups.size === 0 ? <p className="text-sm text-muted">{t('shortcutEmpty')}</p> : (
        <div className="space-y-4">
          {[...groups].map(([group, bindings]) => (
            <div key={group ?? ''}>
              <h3 className="mb-1 text-sm font-semibold text-text">{group ?? t('shortcutGeneral')}</h3>
              <dl className="divide-y divide-line">
                {bindings.map(({ keys, description }) => (
                  <div key={JSON.stringify([keys, description])} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm text-text">
                    <dt className="min-w-0 [overflow-wrap:anywhere]">{description}</dt>
                    <dd className="flex flex-wrap gap-1">
                      {keys.split(/\s+/).flatMap(chord => chord.split(/\+(?=.)/)).map((key, index) => (
                        <Kbd key={index}>{key === '$mod' ? 'Ctrl / ⌘' : key}</Kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      )}
    </Dialog>
  )
}
