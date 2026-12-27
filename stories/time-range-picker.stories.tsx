import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button, Drawer, TimeRangePicker, type TimeRangeValue } from '@artefactoo/platform-ui-react'
import { createI18n } from '@artefactoo/platform-ui-react/i18n'
import './showcase.css'

const providers = {
  ru: createI18n({}, { storageKey: 'range-demo-language-ru', defaultLanguage: 'ru' }).Provider,
  en: createI18n({}, { storageKey: 'range-demo-language-en', defaultLanguage: 'en' }).Provider,
}

interface ExampleProps {
  language: keyof typeof providers
  inDrawer?: boolean
}

function Example({ language, inDrawer = false }: ExampleProps) {
  const Provider = providers[language]
  const [value, setValue] = useState<TimeRangeValue>({ kind: 'preset', preset: '24h' })
  const [open, setOpen] = useState(false)
  const title = language === 'ru' ? 'Период отчета' : 'Report period'
  const picker = <TimeRangePicker value={value} onChange={setValue} retentionDays={14} recentStorageKey="range-demo-recent" />

  return (
    <Provider>
      <main className="showcase">
        {inDrawer ? (
          <>
            <Button size="sm" onClick={() => setOpen(true)}>{title}</Button>
            <Drawer open={open} onClose={() => setOpen(false)} title={title} size="wide">{picker}</Drawer>
          </>
        ) : picker}
      </main>
    </Provider>
  )
}

const meta = {
  title: 'Components/Time range picker',
  render: args => <Example key={args.language} {...args} />,
  args: { language: 'ru' },
  argTypes: {
    language: { options: ['ru', 'en'], control: 'inline-radio' },
    inDrawer: { table: { disable: true } },
  },
} satisfies Meta<ExampleProps>

export default meta
type Story = StoryObj<typeof meta>

export const Inline: Story = {}
export const InDrawer: Story = { args: { inDrawer: true } }
