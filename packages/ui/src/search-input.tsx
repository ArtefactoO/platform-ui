// Поле поиска: иконка лупы слева, единая очистка справа. Все списки получают
// одинаковую механику сброса без route-local кнопок.
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Search, X } from './icons'
import { cn } from './cn'
import { Input } from './input'
import { IconButton } from './icon-button'

const useValueSync = typeof window === 'undefined' ? useEffect : useLayoutEffect

export interface SearchInputProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  ariaLabel?: string
  density?: 'default' | 'compact'
  className?: string
  /** Keep an empty, unfocused search behind an icon button. */
  collapsible?: boolean
  /** Задержка перед onChange; 0 — сразу. Нужна там, где значение уходит в URL. */
  debounceMs?: number
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  disabled,
  ariaLabel,
  density = 'default',
  className,
  collapsible = false,
  debounceMs = 0,
}: SearchInputProps) {
  const { t } = useUIStrings()
  const compact = density === 'compact'
  const [draft, setDraft] = useState(value)
  const lastPropValue = useRef(value)
  const [opened, setOpened] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const pendingFocus = useRef<'input' | 'trigger' | null>(null)
  const setInput = useCallback((input: HTMLInputElement | null) => {
    inputRef.current = input
    if (input && pendingFocus.current === 'input') {
      pendingFocus.current = null
      input.focus({ preventScroll: true })
    }
  }, [])
  const setTrigger = useCallback((trigger: HTMLButtonElement | null) => {
    if (trigger && pendingFocus.current === 'trigger') {
      pendingFocus.current = null
      trigger.focus({ preventScroll: true })
    }
  }, [])
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useValueSync(() => {
    if (value === lastPropValue.current) return
    lastPropValue.current = value
    if (timer.current !== null) {
      clearTimeout(timer.current)
      timer.current = null
    }
    setDraft(value)
  }, [value])
  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current)
  }, [])

  const emit = (next: string) => {
    setDraft(next)
    if (debounceMs <= 0) {
      onChange(next)
      return
    }
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      timer.current = null
      onChange(next)
    }, debounceMs)
  }
  const shown = debounceMs > 0 && value === lastPropValue.current ? draft : value
  const expanded = !collapsible || opened || shown !== ''
  const searchLabel = placeholder ?? ariaLabel ?? t('search')

  const clear = () => {
    if (timer.current !== null) {
      clearTimeout(timer.current)
      timer.current = null
    }
    if (collapsible) inputRef.current?.focus({ preventScroll: true })
    setDraft('')
    onChange('')
  }

  return (
    <div
      className={cn(
        'relative',
        collapsible && 'flex min-w-0 max-w-full items-center justify-end transition-[width] duration-200 ease-out ui-motion-reduce:transition-none',
        collapsible && (expanded ? 'w-64 sm:w-72' : 'w-8 max-sm:w-11 [@media(pointer:coarse)]:w-11'),
        className,
      )}
      onBlur={collapsible ? event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpened(false)
      } : undefined}
      onKeyDown={collapsible && expanded && !disabled ? event => {
        if (event.key !== 'Escape' || event.nativeEvent.isComposing || event.defaultPrevented) return
        event.preventDefault()
        event.stopPropagation()
        if (shown !== '') {
          clear()
        } else {
          pendingFocus.current = 'trigger'
          setOpened(false)
        }
      } : undefined}
    >
      {expanded ? (
        <>
          <Search
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint',
              compact ? 'size-3.5' : 'size-4',
            )}
          />
          <Input
            ref={collapsible ? setInput : undefined}
            data-slot="search-input"
            value={shown}
            onChange={(e) => emit(e.target.value)}
            onFocus={collapsible ? () => setOpened(true) : undefined}
            placeholder={placeholder ?? (collapsible ? searchLabel : undefined)}
            disabled={disabled}
            className={cn(
              'ui-touch-target',
              compact && 'bg-panel2/35 text-xs',
              shown === '' ? 'pl-8' : 'pl-8 pr-14 sm:pr-9 [@media(pointer:coarse)]:pr-14',
            )}
            aria-label={ariaLabel ?? (collapsible ? searchLabel : undefined)}
          />
          {shown !== '' && (
            <span className="absolute right-1 top-1/2 inline-flex -translate-y-1/2">
              <IconButton
                compact
                onClick={clear}
                disabled={disabled}
                label={t('clearSearch')}
                icon={<X className="size-3.5" aria-hidden="true" />}
              />
            </span>
          )}
        </>
      ) : (
        <IconButton
          data-slot="search-toggle"
          ref={setTrigger}
          label={ariaLabel ?? searchLabel}
          tooltipLabel={searchLabel}
          aria-expanded={false}
          disabled={disabled}
          icon={<Search className="size-4" aria-hidden="true" />}
          onClick={() => {
            pendingFocus.current = 'input'
            setOpened(true)
          }}
        />
      )}
    </div>
  )
}
