import { Button } from '@heroui/react/button'
import { ComboBox } from '@heroui/react/combo-box'
import { Input } from '@heroui/react/input'
import { ListBox } from '@heroui/react/list-box'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import type { ReactNode } from 'react'
import { useModalPopoverPortal } from './modal-popover-portal'

export interface MultiComboboxOption {
  value: string
  label: string
  keywords?: string[]
  disabled?: boolean
  icon?: ReactNode
  description?: ReactNode
}

export interface MultiComboboxProps {
  selected: ReadonlySet<string>
  options: readonly MultiComboboxOption[]
  onChange: (selected: ReadonlySet<string>) => void
  label: string
  /** Accessible name of the open dialog. Defaults to the control label. */
  contentAriaLabel?: string
  placeholder?: string
  searchPlaceholder?: string
  emptyText?: string
  allLabel?: string
  disabled?: boolean
  className?: string
  allOption?: {
    checked: boolean
    onChange: (checked: boolean) => void
    disabled?: boolean
    summary?: string
  }
}

export function MultiCombobox({
  selected, options, onChange, label, contentAriaLabel, placeholder, searchPlaceholder,
  emptyText, allLabel, disabled, className, allOption,
}: MultiComboboxProps) {
  const { t } = useUIStrings()
  const { triggerRef, container } = useModalPopoverPortal<HTMLInputElement>()
  const enabled = options.filter(option => !option.disabled)
  const selectedOptions = options.filter(option => selected.has(option.value))
  const all = allOption?.checked ?? (enabled.length > 0 && enabled.every(option => selected.has(option.value)))
  const allName = allLabel ?? t('all')
  const summary = all ? allOption?.summary ?? allName : selectedOptions.map(option => option.label).join(', ')
  const name = label.trim() || placeholder?.trim() || t('chooseValues')

  function toggleAll() {
    if (allOption) {
      allOption.onChange(!all)
      return
    }
    const next = new Set(selected)
    for (const { value } of enabled) {
      if (all) next.delete(value)
      else next.add(value)
    }
    onChange(next)
  }

  return (
    <ComboBox<MultiComboboxOption, 'multiple'>
      aria-label={name}
      selectionMode="multiple"
      value={[...selected]}
      onChange={keys => onChange(new Set(keys.map(String)))}
      disabledKeys={options.filter(option => option.disabled).map(option => option.value)}
      defaultItems={options}
      allowsEmptyCollection
      isDisabled={disabled}
      menuTrigger="focus"
      className={className}
    >
      <ComboBox.InputGroup>
        <Input ref={triggerRef} fullWidth placeholder={searchPlaceholder ?? placeholder ?? t('search')} />
        <ComboBox.Trigger />
      </ComboBox.InputGroup>
      {summary && <span className="truncate text-xs text-muted">{summary}</span>}
      <ComboBox.Popover UNSTABLE_portalContainer={container ?? undefined}>
        <Button size="sm" variant="ghost" aria-pressed={all} isDisabled={allOption?.disabled} onPress={toggleAll}>
          {allName}
        </Button>
        <ListBox<MultiComboboxOption>
          selectionMode="multiple"
          aria-label={contentAriaLabel?.trim() || name}
          renderEmptyState={() => <span className="block p-3 text-sm text-muted">{emptyText ?? t('noMatches')}</span>}
        >
          {option => (
            <ListBox.Item id={option.value} textValue={[option.label, ...(option.keywords ?? [])].join(' ')}>
              {option.icon}
              <span className="min-w-0 flex-1">
                {option.label}
                {option.description != null && <span className="block text-xs text-muted">{option.description}</span>}
              </span>
              <ListBox.ItemIndicator />
            </ListBox.Item>
          )}
        </ListBox>
      </ComboBox.Popover>
    </ComboBox>
  )
}
