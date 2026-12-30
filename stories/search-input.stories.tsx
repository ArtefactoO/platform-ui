import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SearchInput, type SearchInputProps } from '@sintezza/platform-ui-react'

const meta = { title: 'Components/SearchInput', component: SearchInput } satisfies Meta<typeof SearchInput>

export default meta
type Story = StoryObj<typeof meta>

function ToolbarSearch(props: SearchInputProps) {
  const [query, setQuery] = useState(props.value)
  return (
    <div className="mx-auto flex max-w-lg items-center gap-2">
      <span className="shrink-0 text-sm font-medium">Задачи</span>
      <SearchInput {...props} value={query} onChange={setQuery} className="ml-auto" />
    </div>
  )
}

export const Collapsible: Story = {
  args: { value: '', onChange: () => undefined, collapsible: true, placeholder: 'Поиск задач' },
  render: args => <ToolbarSearch {...args} />,
}
