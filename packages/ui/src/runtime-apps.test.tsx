import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AppSwitcher } from './app-switcher'
import { clearRemoteAppIconFailures, createAppSwitcherItems, RemoteAppIcon } from './runtime-apps'

afterEach(() => {
  clearRemoteAppIconFailures()
  vi.restoreAllMocks()
})

it('builds items with the current icon and decorative lazy remote icons with ordered fallbacks', () => {
  const [local, remote, other] = createAppSwitcherItems({
    apps: [
      { id: 'local', name: 'Local', url: '/' },
      { id: 'remote', name: 'Remote', url: 'https://example.com/', description: 'Reports' },
      { id: 'other', name: 'Other', url: 'https://example.org' },
    ],
    currentId: 'local', currentIcon: 'Local mark',
    iconPath: '/mark.png', fallbackIcons: { remote: 'Remote mark' }, defaultIcon: 'Default mark',
  })
  expect(local).toMatchObject({ href: '/', icon: 'Local mark', current: true })
  expect(remote).toMatchObject({ description: 'Reports', href: 'https://example.com/', current: false })
  const { container } = render(<div><span>{remote.icon}</span><span>{other.icon}</span></div>)
  const [remoteImage, otherImage] = container.querySelectorAll('img')
  expect(remoteImage).toHaveAttribute('src', 'https://example.com/mark.png')
  expect(remoteImage).toHaveAttribute('alt', '')
  expect(remoteImage).toHaveAttribute('loading', 'lazy')
  fireEvent.error(remoteImage)
  fireEvent.error(otherImage)
  expect(screen.getByText('Remote mark')).toBeVisible()
  expect(screen.getByText('Default mark')).toBeVisible()
  expect(container.querySelector('img')).toBeNull()
})

it('tries a new image after an error for the previous URL', () => {
  const { container, rerender } = render(<RemoteAppIcon src="/first.png" />)
  fireEvent.error(container.querySelector('img')!)
  expect(container.querySelector('img')).toBeNull()
  rerender(<RemoteAppIcon src="/next.png" />)
  expect(container.querySelector('img')).toHaveAttribute('src', '/next.png')
})

it('reuses a failed URL across mounts and retries it after the cache expires', () => {
  const now = vi.spyOn(Date, 'now').mockReturnValue(1_000)
  const icon = <RemoteAppIcon src="/first.png" fallback="Fallback" />
  const first = render(icon)
  fireEvent.error(first.container.querySelector('img')!)
  first.unmount()
  const second = render(icon)
  expect(screen.getByText('Fallback')).toBeVisible()
  expect(second.container.querySelector('img')).toBeNull()
  second.unmount()
  now.mockReturnValue(301_000)
  const third = render(icon)
  expect(third.container.querySelector('img')).toHaveAttribute('src', '/first.png')
})

it('evicts the oldest failed URL at the cache limit', () => {
  const icon = (index: number) => <RemoteAppIcon src={`/icon-${index}.png`} />
  const { container, rerender } = render(icon(0))
  for (let index = 0; index <= 128; index++) {
    rerender(icon(index))
    fireEvent.error(container.querySelector('img')!)
  }
  rerender(icon(1))
  expect(container.querySelector('img')).toBeNull()
  rerender(icon(0))
  expect(container.querySelector('img')).toHaveAttribute('src', '/icon-0.png')
})

it.each(['header', 'brand'] as const)('compacts the %s title while keeping the trigger named', variant => {
  render(<AppSwitcher apps={[{ id: 'one', name: 'Workspace', href: '/', current: true }]} variant={variant} />)
  expect(screen.getByRole('button', { name: /Workspace/ })).toBeVisible()
  expect(screen.getByText('Workspace')).toHaveClass('max-[380px]:sr-only')
})
