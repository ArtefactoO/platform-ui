import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Card, TargetSelector, type TargetSelectorItem } from '@sintezza/platform-ui-react'

const targets: TargetSelectorItem[] = [
  { id: 'north', name: 'North', status: 'ready', environment: 'Production', detail: 'Replication active' },
  { id: 'west', name: 'West', status: 'degraded', environment: 'Production', telemetry: '842 ms' },
  { id: 'lab', name: 'Lab', status: 'warning', environment: 'Staging', detail: 'Replication lag' },
]
const replicas = Array.from({ length: 10 }, (_, index) => ({
  id: `replica-${index + 1}`, name: `Replica ${index + 1}`, environment: 'Staging', status: 'ready',
}))

const meta = { title: 'Operations/TargetSelector', component: TargetSelector } satisfies Meta<typeof TargetSelector>
export default meta
type Story = StoryObj<typeof meta>

function Example({ items }: { items: readonly TargetSelectorItem[] }) {
  const [selectedId, setSelectedId] = useState('north')
  const target = items.find(item => item.id === selectedId)
  return (
    <TargetSelector items={items} selectedId={selectedId} onSelect={setSelectedId}>
      <Card title={target?.name} padded>{target?.detail ?? target?.status}</Card>
    </TargetSelector>
  )
}

export const Adaptive: Story = {
  args: { items: targets, onSelect: () => {} },
  render: ({ items }) => <Example items={items} />,
}

export const Searchable: Story = {
  args: { items: [...targets, ...replicas], onSelect: () => {} },
  render: ({ items }) => <Example items={items} />,
}
