import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { Popover } from 'radix-ui'
import { Check, Languages } from './icons'
import { IconButton } from './icon-button'
import { cn } from './cn'
import { selectionSurfaceClassName } from './selection-state'

import { createI18n as createCoreI18n, languages as defaultLanguages, languageNames as defaultLanguageNames, useUIStrings, type Language, type I18nOptions, type Messages } from '@sintezza/platform-ui-core/i18n'

export { dateFormatter, localeName, plural, translateMessage, useUILanguage, useUILanguageControl } from '@sintezza/platform-ui-core/i18n'
export type { BuiltinLanguage, Language, LanguageCode, Messages, MessageValues, PluralForms, UILanguageControl } from '@sintezza/platform-ui-core/i18n'

export function createI18n<Key extends string, Lang extends string = Language>(
  catalog: Messages<Key, NoInfer<Lang>>, options: I18nOptions<Lang>,
) {
  const { Provider, useI18n } = createCoreI18n<Key, Lang>(catalog, options)
  const languages = options.languages ?? defaultLanguages as readonly string[] as readonly Lang[]
  const languageNames: Readonly<Record<string, string>> = { ...defaultLanguageNames, ...options.languageNames }

  function LanguageSelect() {
    const { language, setLanguage } = useI18n()
    const [open, setOpen] = useState(false)
    const optionRefs = useRef<Array<HTMLButtonElement | null>>([])
    const initialOption = useRef<number | null>(null)
    const menuId = useId()
    const label = useUIStrings().t('language')
    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
      const selected = optionRefs.current.findIndex((el) => el === document.activeElement)
      let next: number
      switch (event.key) {
        case 'ArrowDown': next = (selected + 1) % languages.length; break
        case 'ArrowUp': next = (selected - 1 + languages.length) % languages.length; break
        case 'Home': next = 0; break
        case 'End': next = languages.length - 1; break
        default: return
      }
      event.preventDefault()
      optionRefs.current[next]?.focus()
    }

    return (
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <IconButton
            id={menuId + '-button'}
            label={label}
            icon={<Languages className="size-4" aria-hidden="true" />}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-controls={open ? menuId : undefined}
            onKeyDown={(event) => {
              if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
              event.preventDefault()
              initialOption.current = event.key === 'ArrowDown' ? 0 : languages.length - 1
              setOpen(true)
            }}
          />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            id={menuId}
            role="menu"
            aria-labelledby={menuId + '-button'}
            align="end"
            sideOffset={4}
            collisionPadding={8}
            onOpenAutoFocus={(event) => {
              const index = initialOption.current ?? languages.indexOf(language)
              initialOption.current = null
              if (optionRefs.current[index] === null || optionRefs.current[index] === undefined) return
              event.preventDefault()
              optionRefs.current[index]?.focus()
            }}
            onKeyDown={onKeyDown}
            className="z-50 min-w-36 rounded-md border border-line bg-panel2 p-1 text-text shadow-[var(--shadow-floating)] focus:outline-none"
          >
            {languages.map((option, index) => (
              <button
                key={option}
                ref={(element) => { optionRefs.current[index] = element }}
                type="button"
                role="menuitemradio"
                tabIndex={-1}
                lang={option}
                aria-checked={option === language}
                onClick={() => { setLanguage(option); setOpen(false) }}
                className={cn(
                  'ui-control-feedback flex min-h-11 w-full items-center justify-between gap-3 rounded px-2.5 py-1.5 text-left text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent',
                  selectionSurfaceClassName(option === language, 'text-text'),
                )}
              >
                <span>{Object.hasOwn(languageNames, option) ? languageNames[option] : option.toUpperCase()}</span>
                {option === language && <Check className="size-3.5 shrink-0" aria-hidden="true" />}
              </button>
            ))}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    )
  }

  return { Provider, useI18n, LanguageSelect }
}
