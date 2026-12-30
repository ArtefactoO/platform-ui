import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { AboutDialog, normalizeBuildSha, normalizeCommitUrlPrefix, type AboutReleaseNoteSource } from './about-dialog'

it('loads on open, retries errors, caches and translates flat and grouped release notes', async () => {
  const loadEntries = vi.fn().mockRejectedValueOnce(new Error('Unavailable')).mockResolvedValueOnce([
    { id: 'flat', date: '2026-06-05', ru: 'Одна запись', en: 'One entry' },
    { id: 'group', date: '2026-06-06', version: '1.2.3', ru: ['Первая', 'Вторая'], en: ['First', 'Second'] },
  ])
  const props = { appName: 'Console', onClose: vi.fn(), loadEntries, buildSha: 'a'.repeat(40), commitUrlPrefix: 'https://example.com/commit/' }
  const { rerender } = render(<AboutDialog {...props} open={false} />)
  expect(loadEntries).not.toHaveBeenCalled()
  rerender(<AboutDialog {...props} open />)
  expect(screen.getByRole('status')).toHaveTextContent('Загрузка')
  expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось загрузить историю изменений')
  fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
  expect(await screen.findByText('Одна запись')).toBeInTheDocument()
  expect(screen.getByText('Вторая')).toBeInTheDocument()
  expect(screen.getByText(/1\.2\.3/)).toBeInTheDocument()
  expect(screen.getByRole('link')).toHaveAttribute('href', props.commitUrlPrefix + props.buildSha)
  rerender(<AboutDialog {...props} open={false} />)
  rerender(<AboutDialog {...props} open language="en" />)
  expect(await screen.findByText('One entry')).toBeInTheDocument()
  expect(screen.getByText('Second')).toBeInTheDocument()
  expect(loadEntries).toHaveBeenCalledTimes(2)
})

it('shows Uzbek release notes and falls back to English when a translation is missing', async () => {
  const loadEntries = async (): Promise<readonly AboutReleaseNoteSource[]> => [
    { id: 'group', date: '2026-06-06', ru: ['Первая'], en: ['First'], uz: ['Birinchi', 'Ikkinchi'] },
    { id: 'flat', date: '2026-06-05', ru: 'Одна запись', en: 'One entry' },
  ]
  render(<AboutDialog appName="Console" open onClose={vi.fn()} loadEntries={loadEntries} language="uz" />)
  expect(await screen.findByText('Birinchi')).toBeInTheDocument()
  expect(screen.getByText('Ikkinchi')).toBeInTheDocument()
  expect(screen.getByText('One entry')).toBeInTheDocument()
  expect(screen.queryByText('First')).not.toBeInTheDocument()
})

it('accepts full hex SHA and HTTPS prefixes without credentials, query or fragment', () => {
  expect(normalizeBuildSha(' F'.padEnd(41, 'a'))).toBe('F'.padEnd(40, 'a'))
  expect(normalizeBuildSha('f'.repeat(39))).toBeUndefined()
  expect(normalizeBuildSha('z'.repeat(40))).toBeUndefined()
  expect(normalizeCommitUrlPrefix('https://example.com/commit/')).toBe('https://example.com/commit/')
  for (const prefix of [
    'http://example.com/', 'https://user:pass@example.com/', 'https://@example.com/',
    'https://example.com/?', 'https://example.com/?q=test', 'https://example.com/#',
    'https://example.com/#commit', 'https:example.com/', 'https:///example.com/',
  ]) {
    expect(normalizeCommitUrlPrefix(prefix)).toBeUndefined()
  }
})
