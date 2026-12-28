import { useId, useState, type AriaAttributes, type KeyboardEvent } from 'react'
import { Popover } from 'radix-ui'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Button } from './button'
import { X } from './icons'
import { Input } from './input'
import { useModalPopoverPortal, useOverlayLandmark } from './modal-popover-portal'

export interface TagInputProps extends AriaAttributes {
  value: string[]
  onChange: (next: string[]) => void
  suggestions?: readonly string[]
  placeholder?: string
  maxTags?: number
  normalize?: (raw: string) => string
  validate?: (tag: string) => string | null
  disabled?: boolean
  readOnly?: boolean
  commitOnBlur?: boolean
  id?: string
}

const trim = (raw: string) => raw.trim()

export function TagInput({
  value, onChange, suggestions, placeholder, maxTags = Infinity, normalize = trim, validate,
  disabled = false, readOnly = false, commitOnBlur = true, id, ...aria
}: TagInputProps) {
  const { t } = useUIStrings()
  const { trigger, triggerRef, container } = useModalPopoverPortal<HTMLInputElement>()
  const listId = useId()
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [focused, setFocused] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [active, setActive] = useState(-1)
  const editable = !disabled && !readOnly
  const query = normalize(draft).toLowerCase()
  const matches = !editable || !focused || dismissed || value.length >= maxTags ? [] :
    [...new Set(suggestions?.map(normalize))].filter(tag => tag && !value.includes(tag) && tag.toLowerCase().includes(query))
  const expanded = matches.length > 0
  const overlay = useOverlayLandmark(container ? null : trigger, expanded)
  const optionId = (index: number) => listId + '-' + index

  function commit(tag: string) {
    if (!editable) return
    if (tag && !value.includes(tag)) {
      const problem = value.length >= maxTags ? t('tagLimit', { count: maxTags }) : validate?.(tag)
      if (problem) {
        setError(problem)
        return
      }
      onChange([...value, tag])
    }
    setDraft('')
    setActive(-1)
    setDismissed(true)
    setError(null)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!editable || event.nativeEvent.isComposing || event.keyCode === 229) return
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && expanded) {
      event.preventDefault()
      const next = event.key === 'ArrowDown' ? (active + 1) % matches.length
        : active <= 0 ? matches.length - 1 : active - 1
      setActive(next)
      trigger?.ownerDocument.getElementById(optionId(next))?.scrollIntoView?.({ block: 'nearest' })
    } else if (event.key === ',' || (event.key === 'Enter' && (draft || (expanded && active >= 0)))) {
      event.preventDefault()
      commit(event.key === 'Enter' && expanded ? matches[active] ?? normalize(draft) : normalize(draft))
    } else if (event.key === 'Backspace' && !draft && value.length > 0) {
      onChange(value.slice(0, -1))
      setError(null)
    }
  }

  return (
    <Popover.Root open={expanded} onOpenChange={open => { if (!open) setDismissed(true) }}>
      <div className="min-w-0 max-w-full">
        <Popover.Anchor asChild>
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5 rounded-md border border-line bg-panel2 p-1.5 focus-within:border-accent">
            {value.map((tag, index) => (
              <span key={index} className="inline-flex max-w-full items-center gap-1 rounded bg-panel px-2 text-sm text-text">
                <span className="truncate" title={tag}>{tag}</span>
                {editable && (
                  <Button variant="ghost" size="sm" className="size-6 min-h-[24px] min-w-[24px] shrink-0 p-0" aria-label={t('tagRemove', { tag })} onClick={() => {
                    onChange(value.filter((_, position) => position !== index))
                    setError(null)
                    trigger?.focus()
                  }}>
                    <X className="size-3.5" aria-hidden="true" />
                  </Button>
                )}
              </span>
            ))}
            <Input
              {...aria}
              aria-label={aria['aria-label'] ?? (aria['aria-labelledby'] || id ? undefined : t('tagsLabel'))}
              aria-describedby={[aria['aria-describedby'], error ? listId + '-error' : undefined].filter(Boolean).join(' ') || undefined}
              aria-invalid={error ? true : aria['aria-invalid']}
              id={id}
              ref={triggerRef}
              className="min-w-24 flex-1 border-0 px-1 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
              role={suggestions && editable ? 'combobox' : undefined}
              aria-autocomplete={suggestions && editable ? 'list' : undefined}
              aria-expanded={suggestions && editable ? expanded : undefined}
              aria-controls={expanded ? listId : undefined}
              aria-activedescendant={expanded && matches[active] !== undefined ? optionId(active) : undefined}
              disabled={disabled}
              readOnly={readOnly}
              placeholder={placeholder}
              value={draft}
              onChange={event => {
                setDraft(event.currentTarget.value)
                setActive(-1)
                setDismissed(false)
                setError(null)
              }}
              onFocus={() => { setFocused(true); setDismissed(false) }}
              onBlur={() => {
                setFocused(false)
                setActive(-1)
                if (commitOnBlur && draft) commit(normalize(draft))
              }}
              onKeyDown={onKeyDown}
            />
          </div>
        </Popover.Anchor>
        {error && <p id={listId + '-error'} className="mt-1 text-sm text-danger" role="alert">{error}</p>}
      </div>
      {expanded && overlay.ready && (
        <Popover.Portal container={container ?? overlay.container}>
          <Popover.Content
            ref={overlay.showSurface}
            id={listId}
            role="listbox"
            aria-label={t('tagSuggestions')}
            aria-modal={undefined}
            align="start"
            sideOffset={4}
            collisionPadding={8}
            data-modal-popover={container ? '' : undefined}
            className="ui-tag-suggestions z-[65] overflow-auto rounded-md border border-line bg-panel p-1 text-text shadow-[var(--elevation-2)]"
            onOpenAutoFocus={event => event.preventDefault()}
            onCloseAutoFocus={event => event.preventDefault()}
            onInteractOutside={event => { if (event.target === trigger) event.preventDefault() }}
          >
            {matches.map((tag, index) => (
              <div key={tag} id={optionId(index)} role="option" aria-selected={index === active}
                className="ui-touch-target flex min-h-8 cursor-pointer items-center rounded px-2 text-sm hover:bg-hover aria-selected:bg-selected"
                onPointerDown={event => { if (event.pointerType === 'mouse') event.preventDefault() }}
                onMouseDown={event => event.preventDefault()}
                onClick={() => { commit(tag); trigger?.focus() }}>
                <span className="truncate">{tag}</span>
              </div>
            ))}
          </Popover.Content>
        </Popover.Portal>
      )}
    </Popover.Root>
  )
}
