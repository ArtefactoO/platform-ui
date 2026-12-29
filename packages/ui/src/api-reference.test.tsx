import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { ApiReference, type ApiReferenceEndpoint } from './api-reference'

const endpoints: readonly ApiReferenceEndpoint[] = [
  { section: 'Jobs', path: '/jobs', method: 'GET', summary: 'List jobs' },
  { section: 'Health', path: '/jobs', method: 'OPTIONS', summary: 'List allowed methods' },
  { section: 'Jobs', path: '/jobs/active', method: 'GET', summary: 'List active jobs' },
  { section: 'Jobs', path: '/jobs', method: 'POST', summary: 'Start a job', note: 'jobs:write' },
  { path: '/status', method: 'report', summary: 'Read system status' },
]

describe('ApiReference', () => {
  it('orders sections and groups each path once within its section', () => {
    render(<ApiReference endpoints={endpoints} sectionOrder={['Health', 'Missing', 'Health']} defaultSection="Diagnostics" />)
    const headings = screen.getAllByRole('heading')
    expect(headings.map(heading => heading.textContent)).toEqual(['Health', 'Jobs', 'Diagnostics'])
    const jobs = within(headings[1].parentElement!)
    expect(jobs.getAllByText('/jobs')).toHaveLength(1)
    expect(jobs.getAllByRole('listitem').map(item => item.textContent)).toEqual([
      'GETList jobs', 'POSTStart a jobjobs:write', 'GETList active jobs',
    ])
    expect(screen.getByText('REPORT')).toHaveClass('bg-info-soft', 'text-info')
  })

  it('matches each searchable field, resets an empty result and copies the prefixed path', async () => {
    const user = userEvent.setup()
    render(<ApiReference endpoints={endpoints} copyPrefix="https://api.example.test" />)
    const search = screen.getByRole('textbox', { name: 'Поиск по API' })
    for (const [term, result] of [['hEALTH', 'OPTIONS'], ['pOsT', 'Start a job'], ['/jobs/ACTIVE', 'List active jobs'], ['SYSTEM status', 'REPORT']]) {
      await user.clear(search)
      await user.type(search, term)
      expect(screen.getByText(result)).toBeInTheDocument()
      expect(screen.getAllByRole('listitem')).toHaveLength(1)
    }
    await user.type(search, ' missing')
    expect(screen.getByText('Эндпоинты не найдены')).toBeInTheDocument()
    const reset = screen.getAllByRole('button', { name: 'Очистить поиск' })[1]
    await user.click(reset)
    expect(search).toHaveFocus()
    expect(screen.getAllByRole('listitem')).toHaveLength(endpoints.length)
    await user.keyboard('missing')
    screen.getAllByRole('button', { name: 'Очистить поиск' })[1].focus()
    await user.keyboard('{Enter}')
    expect(search).toHaveFocus()
    expect(search).toHaveValue('')
    await user.click(screen.getAllByRole('button', { name: 'Скопировать путь' })[0])
    expect(await navigator.clipboard.readText()).toBe('https://api.example.test/jobs')
  })

  it('hides the only fallback heading and allows disabling search', () => {
    render(<ApiReference endpoints={endpoints.slice(-1)} defaultSection="Diagnostics" searchable={false} />)
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
    expect(screen.getByText('/status')).toBeInTheDocument()
  })
})
