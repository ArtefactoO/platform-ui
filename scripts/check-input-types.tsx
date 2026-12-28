import { Combobox, DateTimeInput, MultiCombobox, type ComboboxProps } from '@sintezza/platform-ui-react'
import type { ComponentProps } from 'react'

export function normalize(props: ComponentProps<typeof Combobox>): ComboboxProps {
  return props
}

export function InputConsumer({ combo, onValidity }: {
  combo: ComponentProps<typeof Combobox>
  onValidity: (valid: boolean) => void
}) {
  return <>
    <Combobox {...combo} label={combo.label.trim()} />
    <Combobox placeholder="Engine" contentAriaLabel="Choose an engine" options={[]} onValueChange={() => {}} />
    <MultiCombobox label="Engines" contentAriaLabel="Choose engines" options={[]} selected={new Set()} onChange={() => {}} />
    <DateTimeInput label="Deadline" value="" onChange={() => {}} onDraftValidityChange={valid => onValidity(valid)} />
  </>
}
