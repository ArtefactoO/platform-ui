import type { Meta, StoryObj } from '@storybook/react-vite'
import { ApiReference, type ApiReferenceEndpoint } from '@sintezza/platform-ui-react'

const endpoints: readonly ApiReferenceEndpoint[] = [
  { section: 'Задачи', method: 'GET', path: '/v1/jobs', summary: 'Получить задачи с фильтрами по состоянию и дате запуска' },
  { section: 'Задачи', method: 'POST', path: '/v1/jobs', summary: 'Добавить задачу в очередь', note: 'jobs:write' },
  { section: 'Задачи', method: 'GET', path: '/v1/jobs/{jobId}', summary: 'Проверить состояние задачи' },
  { section: 'Задачи', method: 'PATCH', path: '/v1/jobs/{jobId}', summary: 'Обновить параметры задачи', note: 'jobs:write' },
  { section: 'Задачи', method: 'DELETE', path: '/v1/jobs/{jobId}', summary: 'Отменить задачу до запуска' },
  { section: 'Задачи', method: 'REPORT', path: '/v1/jobs/{jobId}/results/{resultId}/processing-summary', summary: 'Получить сводку обработки результата' },
  { section: 'Диагностика', method: 'HEAD', path: '/v1/health', summary: 'Проверить доступность API' },
]

const meta = {
  title: 'Components/ApiReference',
  component: ApiReference,
  args: { endpoints, className: 'mx-auto max-w-3xl' },
} satisfies Meta<typeof ApiReference>

export default meta
type Story = StoryObj<typeof meta>
export const OrangeDark: Story = { globals: { palette: 'orange', mode: 'dark' } }
export const OrangeLight: Story = { globals: { palette: 'orange', mode: 'light' } }
export const Mobile: Story = {
  globals: { palette: 'orange', mode: 'dark' },
  render: args => <div style={{ maxWidth: 320, marginInline: 'auto' }}><ApiReference {...args} /></div>,
}
