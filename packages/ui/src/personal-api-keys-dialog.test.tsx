import { useState } from 'react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { TimezoneProvider } from '@sintezza/platform-ui-core/timezone'
import { PersonalApiKeysDialog, type PersonalApiKey, type PersonalApiKeysAdapter } from './personal-api-keys-dialog'

const key = { id: 'first', name: 'Read reports', role: 'reader', expiresAt: '2029-01-01T10:00:00Z' }
const props = {
  onClose: () => {},
  maxExpiresAt: '2030-01-01T12:00:00Z',
  roles: [{ value: 'reader', label: 'Reader' }],
}

it('lists a key, validates expiry, creates and displays a masked one-time secret', async () => {
  const user = userEvent.setup()
  const adapter = {
    list: vi.fn().mockResolvedValue({ ownerId: 'one', keys: [key] }),
    create: vi.fn().mockResolvedValue({ secret: 'example-issued-value' }),
    rotate: vi.fn(),
    revoke: vi.fn(),
  }
  const { rerender } = render(<PersonalApiKeysDialog {...props} open ownerId="one" adapter={adapter} />)
  expect(await screen.findByText('Read reports')).toBeInTheDocument()
  await user.type(screen.getByLabelText('Имя ключа'), 'New reports')
  const expiry = screen.getByLabelText('Действует до')
  fireEvent.change(expiry, { target: { value: '2000-01-01T12:00' } })
  fireEvent.blur(expiry)
  await user.click(screen.getByRole('button', { name: 'Создать ключ' }))
  expect(adapter.create).not.toHaveBeenCalled()
  expect(screen.getByRole('alert')).toHaveTextContent(/Укажите дату и время от .* до /)
  fireEvent.change(expiry, { target: { value: '01.01.2029 12:00' } })
  await user.click(screen.getByRole('button', { name: 'Создать ключ' }))
  const reveal = await screen.findByRole('dialog', { name: 'Секрет нового ключа' })
  expect(screen.queryByText('example-issued-value')).not.toBeInTheDocument()
  await user.click(within(reveal).getByRole('button', { name: 'Показать значение' }))
  expect(within(reveal).getByText('example-issued-value')).toBeInTheDocument()
  rerender(<PersonalApiKeysDialog {...props} open ownerId="two" adapter={adapter} />)
  expect(screen.queryByText('example-issued-value')).not.toBeInTheDocument()
  expect(screen.queryByRole('dialog', { name: 'Секрет нового ключа' })).not.toBeInTheDocument()
})

it.each([
  '2026-12-31T23:59:00.000Z',
  '2027-12-31T23:59:01.500Z',
  '2028-02-29T23:59:30.000Z',
  '2028-12-31T23:59:59.999Z',
])('keeps the 365-day preset and submits a valid expiration at %s', async date => {
  vi.useFakeTimers()
  try {
    vi.setSystemTime(new Date(date))
    const maximum = Date.now() + 365 * 86_400_000
    const response = { keys: [], maxExpiresAt: new Date(maximum).toISOString() }
    const initialList = deferred<typeof response>()
    const list = vi.fn().mockReturnValueOnce(initialList.promise).mockResolvedValue(response)
    const create = vi.fn().mockResolvedValue({ secret: 'example-issued-value' })
    render(<PersonalApiKeysDialog {...props} maxExpiresAt={undefined} open ownerId="one"
      durationDays={[7, 30, 90, 365, 366]} adapter={{ list, create, revoke: vi.fn(), rotate: vi.fn() }} />)
    vi.setSystemTime(Date.now() + 1_500)
    await act(async () => initialList.resolve(response))
    const name = screen.getByLabelText('Имя ключа')
    fireEvent.change(name, { target: { value: 'New reports' } })
    expect(screen.queryByRole('button', { name: 'На 366 дн.' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'На 365 дн.' }))
    await act(() => vi.advanceTimersByTimeAsync(30_000))

    const expiry = screen.getByLabelText<HTMLInputElement>('Действует до')
    expect(expiry.checkValidity()).toBe(true)
    expect(expiry.value).toMatch(/^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}$/)
    const expiresAt = new Date(Math.floor(maximum / 60_000) * 60_000).toISOString()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Создать ключ' })) })
    expect(create).toHaveBeenCalledExactlyOnceWith('one', { name: 'New reports', role: 'reader', expiresAt }, expect.any(AbortSignal))
  } finally {
    vi.useRealTimers()
  }
})

it.each([
  { opened: '05:59:30', refreshed: '06:00:29', local: '01:59', expected: '05:59:00' },
  { opened: '06:30:01', refreshed: '06:31:00', local: '01:30', expected: '06:30:00' },
  { opened: '06:30:01', refreshed: '06:31:00', local: '01:30', manual: '01:31', expected: '05:31:00' },
  { opened: '06:30:01', refreshed: '06:29:00', local: '01:30', expected: null },
])('checks the 365-day preset across DST with a refreshed UTC limit of $refreshed ($expected)', async ({ opened, refreshed, local, manual, expected }) => {
  vi.stubEnv('TZ', 'America/New_York')
  vi.useFakeTimers()
  try {
    vi.setSystemTime(new Date(`2026-11-07T${opened}Z`))
    const list = vi.fn().mockResolvedValueOnce({ ...oneOwner, maxExpiresAt: `2027-11-07T${opened}Z` })
      .mockResolvedValue({ ...oneOwner, maxExpiresAt: `2027-11-07T${refreshed}Z` })
    const create = vi.fn().mockResolvedValue({ secret: 'example-issued-value' })
    await act(async () => {
      render(<PersonalApiKeysDialog {...props} open ownerId="one" revalidateOnFocus
        adapter={{ list, create, revoke: vi.fn(), rotate: vi.fn() }} />)
    })
    const name = screen.getByLabelText('Имя ключа')
    fireEvent.change(name, { target: { value: 'New reports' } })
    fireEvent.click(screen.getByRole('button', { name: 'На 365 дн.' }))
    const expiry = screen.getByLabelText<HTMLInputElement>('Действует до')
    expect(expiry).toHaveValue(`07.11.2027 ${local}`)
    if (manual) fireEvent.change(expiry, { target: { value: `2027-11-07T${manual}` } })
    name.focus()
    vi.setSystemTime(Date.now() + 59_000)
    await act(async () => { fireEvent.focus(window) })
    expect(name).toHaveFocus()
    expect(expiry.checkValidity()).toBe(true)
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Создать ключ' })) })

    if (expected) {
      expect(create).toHaveBeenCalledExactlyOnceWith('one', expect.objectContaining({
        expiresAt: `2027-11-07T${expected}.000Z`,
      }), expect.any(AbortSignal))
    } else {
      expect(create).not.toHaveBeenCalled()
      expect(screen.getByRole('alert')).toHaveTextContent('Укажите будущую дату в пределах разрешенного срока')
    }
  } finally {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  }
})

it.each([
  ['01:59', '06:59'],
  ['02:30', null],
  ['03:00', '07:00'],
])('validates manual expiration at %s across the spring DST gap', async (local, utc) => {
  vi.stubEnv('TZ', 'America/New_York')
  vi.useFakeTimers()
  try {
    vi.setSystemTime(new Date('2027-02-01T10:00:00Z'))
    const create = vi.fn().mockResolvedValue({ secret: 'example-issued-value' })
    await act(async () => {
      render(<PersonalApiKeysDialog {...props} open ownerId="one"
        adapter={{ list: vi.fn().mockResolvedValue(oneOwner), create, revoke: vi.fn(), rotate: vi.fn() }} />)
    })
    fireEvent.change(screen.getByLabelText('Имя ключа'), { target: { value: 'New reports' } })
    const expiry = screen.getByLabelText('Действует до')
    fireEvent.change(expiry, { target: { value: `14.03.2027 ${local}` } })
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Создать ключ' })) })

    if (utc) {
      expect(create).toHaveBeenCalledExactlyOnceWith('one', expect.objectContaining({
        expiresAt: `2027-03-14T${utc}:00.000Z`,
      }), expect.any(AbortSignal))
    } else {
      expect(create).not.toHaveBeenCalled()
      expect(expiry).toBeInvalid()
      expect(screen.getByRole('alert')).toHaveTextContent('Укажите будущую дату в пределах разрешенного срока')
    }
  } finally {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  }
})

it('refreshes list after 409 and ignores a late secret when the owner changes', async () => {
  const user = userEvent.setup()
  let finish!: (value: { secret: string }) => void
  const rotate = vi.fn<PersonalApiKeysAdapter['rotate']>().mockImplementation(() => new Promise((resolve) => { finish = resolve }))
  const adapter = {
    list: vi.fn().mockResolvedValue([key]),
    create: vi.fn(),
    rotate,
    revoke: vi.fn().mockRejectedValue({ status: 409 }),
  }
  const { rerender } = render(<PersonalApiKeysDialog {...props} open ownerId="one" adapter={adapter} />)
  await user.click(await screen.findByRole('button', { name: 'Отозвать Read reports' }))
  expect(adapter.revoke).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Отозвать' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Ключ уже изменился')
  await waitFor(() => expect(adapter.list).toHaveBeenCalledTimes(2))
  await user.click(screen.getByRole('button', { name: 'Перевыпустить Read reports' }))
  await user.click(screen.getByRole('button', { name: 'Перевыпустить' }))
  expect(rotate).toHaveBeenCalledOnce()
  rerender(<PersonalApiKeysDialog {...props} open ownerId="two" adapter={adapter} />)
  expect(rotate.mock.calls[0][2].aborted).toBe(true)
  await act(async () => finish({ secret: 'example-late-value' }))
  expect(screen.queryByRole('dialog', { name: 'Секрет нового ключа' })).not.toBeInTheDocument()
})

it('drops an open confirmation when a concurrent change refreshes the key list', async () => {
  const user = userEvent.setup()
  const adapter = {
    list: vi.fn().mockResolvedValueOnce([key]).mockResolvedValueOnce([]),
    create: vi.fn().mockRejectedValue({ status: 409 }),
    rotate: vi.fn(),
    revoke: vi.fn(),
  }
  render(<PersonalApiKeysDialog {...props} open ownerId="one" adapter={adapter} />)
  await user.click(await screen.findByRole('button', { name: 'Отозвать Read reports' }))
  expect(screen.getByRole('button', { name: 'Отозвать' })).toBeEnabled()

  fireEvent.change(screen.getByLabelText('Имя ключа'), { target: { value: 'New reports' } })
  fireEvent.change(screen.getByLabelText('Действует до'), { target: { value: '2029-01-01T12:00' } })
  await user.click(screen.getByRole('button', { name: 'Создать ключ' }))
  expect(await screen.findByText('У вас пока нет API-ключей.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Отозвать/ })).not.toBeInTheDocument()
  expect(adapter.list).toHaveBeenCalledTimes(2)
  expect(adapter.create).toHaveBeenCalledOnce()
  expect(adapter.revoke).not.toHaveBeenCalled()
})

it('hides the old key while refreshing after revoke and retries only the failed list', async () => {
  const user = userEvent.setup()
  let rejectRefresh!: (error: Error) => void
  const refresh = new Promise<readonly typeof key[]>((_resolve, reject) => { rejectRefresh = reject })
  const adapter = {
    list: vi.fn().mockResolvedValueOnce([key]).mockReturnValueOnce(refresh).mockResolvedValueOnce([]),
    create: vi.fn(),
    rotate: vi.fn(),
    revoke: vi.fn().mockResolvedValue(undefined),
  }
  render(<PersonalApiKeysDialog {...props} open ownerId="one" adapter={adapter} />)
  await user.click(await screen.findByRole('button', { name: 'Отозвать Read reports' }))
  await user.click(screen.getByRole('button', { name: 'Отозвать' }))
  expect(adapter.revoke).toHaveBeenCalledExactlyOnceWith('one', key.id, expect.any(AbortSignal))
  await waitFor(() => expect(adapter.list).toHaveBeenCalledTimes(2))
  expect(screen.queryByRole('button', { name: /Отозвать/ })).not.toBeInTheDocument()

  await act(async () => rejectRefresh(new Error('List unavailable')))
  expect(screen.getByRole('alert')).toHaveTextContent('Не удалось загрузить список ключей.')
  expect(screen.queryByRole('button', { name: /Отозвать/ })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Повторить' }))
  expect(await screen.findByText('У вас пока нет API-ключей.')).toBeInTheDocument()
  expect(adapter.list).toHaveBeenCalledTimes(3)
  expect(adapter.revoke).toHaveBeenCalledOnce()
  expect(adapter.create).not.toHaveBeenCalled()
  expect(adapter.rotate).not.toHaveBeenCalled()
})

it.each([
  { source: 'initial load', revoke: false },
  { source: 'refresh after revoke', revoke: true },
])('keeps list retry available after form errors following a failed $source', async ({ revoke }) => {
  const user = userEvent.setup()
  const list = vi.fn()
  if (revoke) list.mockResolvedValueOnce([key])
  list.mockRejectedValueOnce(new Error('List unavailable'))
    .mockResolvedValueOnce([{ ...key, id: 'fresh', name: 'Fresh reports' }])
  const adapter = {
    list,
    create: vi.fn().mockRejectedValue({ status: 500 }),
    rotate: vi.fn(),
    revoke: vi.fn().mockResolvedValue(undefined),
  }
  render(<PersonalApiKeysDialog {...props} open ownerId="one" adapter={adapter} />)
  if (revoke) {
    await user.click(await screen.findByRole('button', { name: 'Отозвать Read reports' }))
    await user.click(screen.getByRole('button', { name: 'Отозвать' }))
  }
  expect(await screen.findByRole('button', { name: 'Повторить' })).toBeEnabled()
  expect(screen.queryByRole('button', { name: 'Отозвать Read reports' })).not.toBeInTheDocument()

  fireEvent.change(screen.getByLabelText('Имя ключа'), { target: { value: 'New reports' } })
  const expiry = screen.getByLabelText('Действует до')
  fireEvent.change(expiry, { target: { value: '2000-01-01T12:00' } })
  fireEvent.blur(expiry)
  await user.click(screen.getByRole('button', { name: 'Создать ключ' }))
  expect(expiry).toBeInvalid()
  expect(adapter.create).not.toHaveBeenCalled()
  expect.soft(screen.queryByRole('button', { name: 'Повторить' })).toBeEnabled()

  fireEvent.change(expiry, { target: { value: '2029-01-01T12:00' } })
  await user.click(screen.getByRole('button', { name: 'Создать ключ' }))
  expect(await screen.findByText(/Не удалось подтвердить создание ключа/)).toBeInTheDocument()
  expect(adapter.create).toHaveBeenCalledOnce()
  expect(list).toHaveBeenCalledTimes(revoke ? 2 : 1)
  expect(screen.getByText('Не удалось загрузить список ключей.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Отозвать Read reports' })).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Повторить' }))
  expect(await screen.findByRole('button', { name: 'Отозвать Fresh reports' })).toBeEnabled()
  expect(screen.queryByRole('button', { name: 'Повторить' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Отозвать Read reports' })).not.toBeInTheDocument()
  expect(list).toHaveBeenCalledTimes(revoke ? 3 : 2)
  expect(adapter.create).toHaveBeenCalledOnce()
  expect(adapter.revoke).toHaveBeenCalledTimes(revoke ? 1 : 0)
  expect(adapter.rotate).not.toHaveBeenCalled()
})

it('passes purge preconditions for active and inactive keys and refreshes on conflicts', async () => {
  const createdAt = '2026-04-04T10:00:00Z'
  const revoked = { ...key, id: 'revoked', name: 'Old reports', createdAt, revokedAt: createdAt, prefix: 'sample_' }
  const expired = { ...key, id: 'expired', name: 'Expired reports', expiresAt: '2020-01-01T10:00:00Z' }
  const purge = vi.fn().mockRejectedValueOnce({ status: 409 }).mockResolvedValueOnce(undefined)
  const list = vi.fn().mockResolvedValue([key, revoked, expired])
  render(<PersonalApiKeysDialog {...props} open ownerId="one" adapter={{ list, purge, create: vi.fn(), rotate: vi.fn(), revoke: vi.fn() }} />)
  const activePurge = await screen.findByRole('button', { name: 'Удалить Read reports' })
  expect(screen.getAllByRole('listitem').map(row => within(row).getAllByRole('button').map(button => button.getAttribute('aria-label')))).toEqual([
    ['Перевыпустить Read reports', 'Отозвать Read reports', 'Удалить Read reports'],
    ['Удалить Old reports'],
    ['Перевыпустить Expired reports', 'Удалить Expired reports'],
  ])
  fireEvent.keyDown(activePurge, { key: 'Tab' })
  act(() => activePurge.focus())
  expect(within(screen.getByRole('dialog')).getByRole('tooltip')).toHaveTextContent(/^Удалить$/)
  fireEvent.click(activePurge)
  expect(screen.getByText(/Удалить активный ключ/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Удалить' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Ключ уже изменился')
  expect(purge).toHaveBeenNthCalledWith(1, 'one', key.id, { requireInactive: false }, expect.any(AbortSignal))
  fireEvent.click(await screen.findByRole('button', { name: 'Удалить Old reports' }))
  expect(screen.getByText(/Удалить неактивный ключ/)).toBeInTheDocument()
  expect(screen.getByText('sample_')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Удалить' }))
  expect(purge).toHaveBeenNthCalledWith(2, 'one', revoked.id, { expectedCreatedAt: createdAt, requireInactive: true }, expect.any(AbortSignal))
  await waitFor(() => expect(list).toHaveBeenCalledTimes(3))
})

it('formats key metadata in the selected application timezone', async () => {
  const timestamp = '2029-01-01T10:00:00Z'
  const list = vi.fn().mockResolvedValue([{ ...key, createdAt: timestamp, lastUsedAt: timestamp }])
  render(
    <TimezoneProvider storageKey="api-keys-test-timezone" defaultTimeZone="Asia/Tokyo">
      <PersonalApiKeysDialog {...props} open ownerId="one" adapter={{ list, create: vi.fn(), revoke: vi.fn(), rotate: vi.fn() }} />
    </TimezoneProvider>,
  )
  const row = await screen.findByRole('listitem')
  expect(within(row).getAllByText(/19:00$/)).toHaveLength(3)
})

it('closes stale confirmations when a key expires and rejects another list owner', async () => {
  const list = vi.fn().mockResolvedValueOnce({ ownerId: 'one', keys: [key] })
    .mockResolvedValueOnce({ ownerId: 'one', keys: [{ ...key, expiresAt: '2020-01-01' }] })
    .mockResolvedValueOnce({ ownerId: 'two', keys: [key] })
  const purge = vi.fn()
  render(<PersonalApiKeysDialog {...props} open revalidateOnFocus adapter={{ list, purge, create: vi.fn(), rotate: vi.fn(), revoke: vi.fn() }} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Удалить Read reports' }))
  fireEvent.focus(window)
  expect(await screen.findByRole('alert')).toHaveTextContent('Ключ изменился или исчез')
  expect(screen.queryByRole('button', { name: 'Удалить' })).not.toBeInTheDocument()
  expect(list).toHaveBeenNthCalledWith(2, 'one', expect.any(AbortSignal))

  fireEvent.change(screen.getByLabelText('Имя ключа'), { target: { value: 'Draft name' } })
  fireEvent.focus(window)
  expect(await screen.findByText(/Владелец ключей изменился/)).toBeInTheDocument()
  expect(screen.getByLabelText('Имя ключа')).toHaveValue('')
  expect(screen.getByRole('button', { name: 'Создать ключ' })).toBeDisabled()
  expect(purge).not.toHaveBeenCalled()
})

it('enforces Unicode name length, uses server limits and rejects a secret for a different owner', async () => {
  const create = vi.fn().mockResolvedValue({ secret: 'example-other-value', ownerId: 'two' })
  const list = vi.fn().mockResolvedValue({ keys: [key], ownerId: 'one', allowedRoles: ['reader'] })
  render(<PersonalApiKeysDialog {...props} roles={[...props.roles, { value: 'writer', label: 'Writer' }]}
    open ownerId="one" durationDays={[7, 10_000]} adapter={{ list, create, rotate: vi.fn(), revoke: vi.fn() }} />)
  expect(await screen.findByText(key.name)).toBeInTheDocument()
  expect(screen.getByRole('combobox', { name: 'Роль' })).toHaveTextContent('Reader')
  expect(screen.queryByRole('button', { name: /10000/ })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'На 7 дн.' }))
  const name = screen.getByLabelText('Имя ключа')
  const submit = screen.getByRole('button', { name: 'Создать ключ' })
  fireEvent.change(name, { target: { value: '🗝'.repeat(129) } })
  fireEvent.click(submit)
  expect(await screen.findByRole('alert')).toHaveTextContent('128 символов')
  expect(create).not.toHaveBeenCalled()
  fireEvent.change(name, { target: { value: ' 🗝' + '🗝'.repeat(127) + ' ' } })
  fireEvent.click(submit)
  expect(await screen.findByRole('alert')).toHaveTextContent('Владелец ключей изменился')
  expect(create).toHaveBeenCalledExactlyOnceWith('one', expect.objectContaining({ name: '🗝'.repeat(128) }), expect.any(AbortSignal))
  expect(screen.queryByRole('dialog', { name: 'Секрет нового ключа' })).not.toBeInTheDocument()
})

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((success, failure) => { resolve = success; reject = failure })
  return { promise, resolve, reject }
}

function submitNewKey() {
  fireEvent.change(screen.getByLabelText('Имя ключа'), { target: { value: 'New reports' } })
  fireEvent.change(screen.getByLabelText('Действует до'), { target: { value: '2029-01-01T12:00' } })
  fireEvent.click(screen.getByRole('button', { name: 'Создать ключ' }))
}

const oneOwner = { ownerId: 'one', keys: [key] }
const revealDialog = () => screen.getByRole('dialog', { name: 'Секрет нового ключа' })

function expectSecretLocked() {
  expect(screen.queryByText('example-issued-value')).not.toBeInTheDocument()
  expect(within(revealDialog()).getByRole('button', { name: 'Показать значение' })).toBeDisabled()
  expect(within(revealDialog()).getByRole('button', { name: 'Копировать значение' })).toBeDisabled()
}

function expectSecretDiscarded() {
  expect(screen.queryByRole('dialog', { name: 'Секрет нового ключа' })).not.toBeInTheDocument()
  expect(screen.queryByText('example-issued-value')).not.toBeInTheDocument()
}

it.each([
  ['create', 'one'], ['create', undefined], ['rotate', 'one'], ['rotate', undefined],
] as const)('discards the %s secret when its owner check with ownerId %s becomes stale', async (action, ownerId) => {
  const older = deferred<{ ownerId?: string; keys: PersonalApiKey[] }>()
  const newer = deferred<typeof oneOwner>()
  const list = vi.fn().mockResolvedValueOnce(oneOwner)
    .mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise)
  const create = vi.fn().mockResolvedValue({ secret: 'example-issued-value' })
  const rotate = vi.fn().mockResolvedValue({ secret: 'example-issued-value' })
  render(<PersonalApiKeysDialog {...props} open ownerId="one" revalidateOnFocus
    adapter={{ list, create, revoke: vi.fn(), rotate }} />)
  await screen.findByText(key.name)
  if (action === 'create') submitNewKey()
  else {
    fireEvent.click(screen.getByRole('button', { name: 'Перевыпустить Read reports' }))
    fireEvent.click(screen.getByRole('button', { name: 'Перевыпустить' }))
  }
  await waitFor(() => expect(list).toHaveBeenCalledTimes(2))
  expectSecretLocked()

  fireEvent.focus(window)
  await act(async () => older.resolve({ keys: [key], ownerId }))
  expect(list).toHaveBeenCalledTimes(3)
  expectSecretDiscarded()
  await act(async () => newer.resolve({ ...oneOwner, keys: [{ ...key, name: 'Updated reports' }] }))
  expect(screen.getByText('Updated reports')).toBeInTheDocument()
  expectSecretDiscarded()
  expect(create).toHaveBeenCalledTimes(action === 'create' ? 1 : 0)
  expect(rotate).toHaveBeenCalledTimes(action === 'rotate' ? 1 : 0)
})

it.each(['one', 'two'])('discards a revealed secret after a stale list, with %s in the next response', async refreshedOwner => {
  const initialCheck = deferred<typeof oneOwner>()
  const older = deferred<typeof oneOwner>()
  const newer = deferred<typeof oneOwner>()
  const list = vi.fn().mockResolvedValueOnce(oneOwner).mockReturnValueOnce(initialCheck.promise)
    .mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise)
  const create = vi.fn().mockResolvedValue({ secret: 'example-issued-value', ownerId: 'one' })
  render(<PersonalApiKeysDialog {...props} open ownerId="one" revalidateOnFocus
    adapter={{ list, create, revoke: vi.fn(), rotate: vi.fn() }} />)
  await screen.findByText(key.name)
  submitNewKey()
  await waitFor(() => expect(list).toHaveBeenCalledTimes(2))
  expectSecretLocked()
  await act(async () => initialCheck.resolve(oneOwner))
  fireEvent.click(within(revealDialog()).getByRole('button', { name: 'Показать значение' }))
  expect(within(revealDialog()).getByText('example-issued-value')).toBeInTheDocument()

  fireEvent.focus(window)
  fireEvent(document, new Event('visibilitychange'))
  expectSecretLocked()
  expect(list).toHaveBeenCalledTimes(3)
  await act(async () => older.resolve(oneOwner))
  expect(list).toHaveBeenCalledTimes(4)
  expectSecretDiscarded()
  await act(async () => newer.resolve({ ...oneOwner, ownerId: refreshedOwner }))
  expectSecretDiscarded()
  if (refreshedOwner === 'two') {
    expect(await screen.findByRole('alert')).toHaveTextContent('Владелец ключей изменился')
    expect(screen.getByLabelText('Имя ключа')).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Создать ключ' })).toBeDisabled()
  } else {
    expect(screen.getByText(key.name)).toBeInTheDocument()
  }
  expect(list).toHaveBeenCalledTimes(4)
  expect(create).toHaveBeenCalledOnce()
})

it.each([
  ['create', 401], ['create', 503], ['rotate', 401], ['rotate', 503],
] as const)('discards the secret from %s after GET %s, even when retry succeeds', async (action, status) => {
  const checking = deferred<typeof oneOwner>()
  const list = vi.fn().mockResolvedValueOnce(oneOwner).mockReturnValueOnce(checking.promise)
    .mockResolvedValueOnce(oneOwner)
  const issue = vi.fn().mockResolvedValue({ secret: 'example-issued-value' })
  render(<PersonalApiKeysDialog {...props} open ownerId="one"
    adapter={{ list, create: issue, revoke: vi.fn(), rotate: issue }} />)
  await screen.findByText(key.name)
  if (action === 'create') submitNewKey()
  else {
    fireEvent.click(screen.getByRole('button', { name: 'Перевыпустить Read reports' }))
    fireEvent.click(screen.getByRole('button', { name: 'Перевыпустить' }))
  }
  await waitFor(() => expect(list).toHaveBeenCalledTimes(2))
  expectSecretLocked()

  await act(async () => checking.reject({ status }))
  expect(screen.queryByRole('dialog', { name: 'Секрет нового ключа' })).not.toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent('Не удалось загрузить список ключей')
  fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
  await screen.findByText(key.name)
  expect(screen.queryByRole('dialog', { name: 'Секрет нового ключа' })).not.toBeInTheDocument()
  expect(screen.queryByText('example-issued-value')).not.toBeInTheDocument()
  expect(list).toHaveBeenCalledTimes(3)
  expect(issue).toHaveBeenCalledOnce()
})

it.each(['close', 'unmount', 'unknown owner'])('does not expose a pending secret after %s', async mode => {
  const checking = deferred<{ ownerId?: string; keys: PersonalApiKey[] }>()
  const list = vi.fn().mockResolvedValueOnce(oneOwner).mockReturnValueOnce(checking.promise)
  const rotate = vi.fn().mockResolvedValue({ secret: 'example-issued-value' })
  const adapter = { list, create: vi.fn(), revoke: vi.fn(), rotate }
  const { rerender } = render(<PersonalApiKeysDialog {...props} open ownerId="one" adapter={adapter} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Перевыпустить Read reports' }))
  fireEvent.click(screen.getByRole('button', { name: 'Перевыпустить' }))
  await waitFor(() => expect(list).toHaveBeenCalledTimes(2))
  expectSecretLocked()
  const signal = list.mock.calls[1][1] as AbortSignal
  if (mode === 'close') {
    fireEvent.click(within(revealDialog()).getAllByRole('button', { name: 'Закрыть' }).at(-1)!)
  } else if (mode === 'unmount') {
    rerender(<PersonalApiKeysDialog {...props} open={false} ownerId="one" adapter={adapter} />)
    expect(signal.aborted).toBe(true)
  }
  await act(async () => checking.resolve(mode === 'unknown owner' ? { keys: [key] } : oneOwner))
  if (mode === 'unknown owner') expect(screen.getByRole('alert')).toHaveTextContent('Не удалось подтвердить владельца')
  expect(screen.queryByRole('dialog', { name: 'Секрет нового ключа' })).not.toBeInTheDocument()
  expect(screen.queryByText('example-issued-value')).not.toBeInTheDocument()
  expect(rotate).toHaveBeenCalledOnce()
})

it.each([true, false])('rejects a mutated row with the original array identity (list refresh: %s)', async refresh => {
  const cachedKey = { ...key, createdAt: '2026-01-03T11:00:00Z' }
  const cachedKeys = [cachedKey]
  const list = vi.fn().mockResolvedValue({ keys: cachedKeys, ownerId: 'one' })
  const purge = vi.fn()
  render(<PersonalApiKeysDialog {...props} open ownerId="one" revalidateOnFocus
    adapter={{ list, purge, create: vi.fn(), revoke: vi.fn(), rotate: vi.fn() }} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Удалить Read reports' }))
  cachedKey.createdAt = '2026-03-01T11:00:00Z'

  if (refresh) fireEvent.focus(window)
  else fireEvent.click(screen.getByRole('button', { name: 'Удалить' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('Ключ изменился или исчез')
  expect(screen.queryByRole('button', { name: 'Удалить' })).not.toBeInTheDocument()
  expect(list).toHaveBeenCalledTimes(refresh ? 2 : 1)
  expect(purge).not.toHaveBeenCalled()
})

it.each(['create', 'revoke'])('reads the new parent adapter after an asynchronous %s', async action => {
  const list = vi.fn()
  const response = deferred<void>()
  const awaitResponse = () => {
    window.setTimeout(() => response.resolve(undefined), 50) // arch-ok: fake service response timer advanced explicitly by the test
    return response.promise
  }
  function Fixture() {
    const [keys, setKeys] = useState<readonly PersonalApiKey[]>([key])
    const adapter: PersonalApiKeysAdapter = {
      list: async () => { list(keys); return { keys, ownerId: 'one' } },
      create: async (_owner, input) => {
        await awaitResponse()
        setKeys(previous => [...previous, { ...input, id: 'new' }])
        return { secret: 'example-issued-value' }
      },
      revoke: async (_owner, id) => {
        await awaitResponse()
        setKeys(previous => previous.filter(key => key.id !== id))
      },
      rotate: vi.fn(),
    }
    return <PersonalApiKeysDialog {...props} open ownerId="one" adapter={adapter} />
  }

  vi.useFakeTimers()
  try {
    await act(async () => { render(<Fixture />) })
    if (action === 'create') {
      submitNewKey()
    } else {
      fireEvent.click(screen.getByRole('button', { name: 'Отозвать Read reports' }))
      fireEvent.click(screen.getByRole('button', { name: 'Отозвать' }))
    }
    await act(() => vi.advanceTimersByTimeAsync(49))
    expect(list).toHaveBeenCalledTimes(1)
    await act(() => vi.advanceTimersByTimeAsync(1))
    if (action === 'create') {
      fireEvent.click(within(revealDialog()).getAllByRole('button', { name: 'Закрыть' }).at(-1)!)
      expect(screen.getByText('New reports')).toBeInTheDocument()
    } else {
      expect(screen.getByText('У вас пока нет API-ключей.')).toBeInTheDocument()
    }
    expect(list).toHaveBeenCalledTimes(2)
    expect(list.mock.calls[1][0].map((key: PersonalApiKey) => key.id)).toEqual(action === 'create' ? ['first', 'new'] : [])
  } finally {
    vi.useRealTimers()
  }
})

it('preserves last successful form limits across failed background lists until a successful retry', async () => {
  const list = vi.fn().mockResolvedValueOnce({ ownerId: 'one', keys: [key], allowedRoles: ['reader'], maxExpiresAt: '2029-03-01T12:00' })
    .mockRejectedValueOnce(new Error('Unavailable'))
    .mockResolvedValueOnce({ ownerId: 'one', keys: [key], allowedRoles: ['writer'], maxExpiresAt: '2029-06-01T12:00' })
  render(<PersonalApiKeysDialog {...props} open ownerId="one" revalidateOnFocus
    roles={[...props.roles, { value: 'writer', label: 'Writer' }]}
    adapter={{ list, create: vi.fn(), revoke: vi.fn(), rotate: vi.fn() }} />)
  await screen.findByText(key.name)
  const name = screen.getByLabelText('Имя ключа')
  name.focus()
  fireEvent.change(name, { target: { value: 'Draft name' } })
  fireEvent.focus(window)
  expect(name).toHaveFocus()
  const retry = await screen.findByRole('button', { name: 'Повторить' })
  expect(name).toHaveFocus()
  expect(name).toHaveValue('Draft name')
  expect(retry).toBeEnabled()
  expect(screen.queryByRole('option', { name: 'Writer' })).not.toBeInTheDocument()
  const expiry = screen.getByLabelText('Действует до')
  fireEvent.change(expiry, { target: { value: '2029-04-01T12:00' } })
  fireEvent.click(screen.getByRole('button', { name: 'Создать ключ' }))
  expect(expiry).toBeInvalid()
  fireEvent.click(retry)
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Роль' })).toHaveTextContent('Writer'))
})

it.each(['one', 'two'])('closes the role picker during revalidation when the list returns owner %s', async ownerId => {
  const user = userEvent.setup()
  const refreshing = deferred<typeof oneOwner>()
  const list = vi.fn().mockResolvedValueOnce(oneOwner).mockReturnValueOnce(refreshing.promise)
  render(<PersonalApiKeysDialog {...props} open ownerId="one" revalidateOnFocus
    roles={[...props.roles, { value: 'writer', label: 'Writer' }]}
    adapter={{ list, create: vi.fn(), revoke: vi.fn(), rotate: vi.fn() }} />)
  await screen.findByText(key.name)
  const role = screen.getByRole('combobox', { name: 'Роль' })
  role.focus()
  await user.keyboard('{Enter}')
  const writer = await screen.findByRole('option', { name: 'Writer' })
  writer.focus()
  expect(writer).toHaveFocus()

  fireEvent.focus(window)
  expect(role).toBeDisabled()
  expect(role).toHaveAttribute('aria-expanded', 'false')
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  fireEvent.keyDown(writer, { key: 'Enter' })
  fireEvent.click(writer)
  expect(role).toHaveTextContent('Reader')

  await act(async () => refreshing.resolve({ ...oneOwner, ownerId }))
  expect(role).toHaveAttribute('aria-expanded', 'false')
  expect(role).toHaveTextContent('Reader')
  if (ownerId === 'two') {
    expect(role).toBeDisabled()
    expect(screen.getByRole('alert')).toHaveTextContent('Владелец ключей изменился')
  } else {
    role.focus()
    await user.keyboard('{Enter}')
    const reopenedWriter = await screen.findByRole('option', { name: 'Writer' })
    reopenedWriter.focus()
    await user.keyboard('{Enter}')
    expect(role).toHaveTextContent('Writer')
  }
})

it.each([
  { role: 'combobox', name: 'Роль' },
  { role: 'textbox', name: 'Действует до', keepFocus: true },
  { role: 'button', name: 'На 7 дн.' },
  { role: 'button', name: 'Открыть календарь', keepFocus: true },
  { role: 'combobox', name: 'Роль', moveToName: true },
  { role: 'combobox', name: 'Роль', ownerChanged: true },
])('handles focus after owner revalidation (%j)', async ({ role, name, moveToName, ownerChanged, keepFocus }) => {
  const refreshing = deferred<typeof oneOwner>()
  const list = vi.fn().mockResolvedValueOnce(oneOwner).mockReturnValueOnce(refreshing.promise)
  render(<PersonalApiKeysDialog {...props} open ownerId="one" revalidateOnFocus
    adapter={{ list, create: vi.fn(), revoke: vi.fn(), rotate: vi.fn() }} />)
  await screen.findByText(key.name)
  const control = screen.getByRole(role, { name })
  control.focus()
  expect(control).toHaveFocus()

  act(() => {
    fireEvent.focus(window)
    // Simulate Chromium's focus loss before jsdom makes the control unfocusable.
    if (!keepFocus) control.blur()
  })
  if (keepFocus) expect(control).toBeEnabled()
  else expect(control).toBeDisabled()
  expect(keepFocus ? control : document.body).toHaveFocus()
  const nameInput = screen.getByRole('textbox', { name: 'Имя ключа' })
  if (moveToName) nameInput.focus()
  await act(async () => refreshing.resolve({ ...oneOwner, ownerId: ownerChanged ? 'two' : 'one' }))

  expect(ownerChanged ? document.body : moveToName ? nameInput : control).toHaveFocus()
})

it('uses the role picker and calendar, and resets the role and date after issuing a key', async () => {
  const user = userEvent.setup()
  const create = vi.fn().mockResolvedValue({ secret: 'example-issued-value' })
  render(<PersonalApiKeysDialog {...props} open ownerId="one"
    roles={[...props.roles, { value: 'writer', label: 'Writer' }]}
    adapter={{ list: vi.fn().mockResolvedValue(oneOwner), create, rotate: vi.fn(), revoke: vi.fn() }} />)
  await screen.findByText(key.name)
  const role = screen.getByRole('combobox', { name: 'Роль' })
  role.focus()
  await user.keyboard('{Enter}')
  const writer = await screen.findByRole('option', { name: 'Writer' })
  writer.focus()
  await user.keyboard('{Enter}')
  expect(role).toHaveTextContent('Writer')

  fireEvent.change(screen.getByRole('textbox', { name: 'Имя ключа' }), { target: { value: 'Calendar key' } })
  const expiry = screen.getByRole('textbox', { name: 'Действует до' })
  fireEvent.change(expiry, { target: { value: '01.01.2029 12:00' } })
  await user.click(screen.getByRole('button', { name: 'Открыть календарь' }))
  const calendar = await screen.findByRole('dialog', { name: 'Выбрать дату и время' })
  const grid = within(calendar).getByRole('grid')
  await user.click(within(grid).getByRole('button', { name: /, 3 января/ }))
  await user.click(within(calendar).getByRole('button', { name: 'Применить' }))
  expect(expiry).toHaveValue('03.01.2029 12:00')
  await user.click(screen.getByRole('button', { name: 'Создать ключ' }))
  expect(create).toHaveBeenCalledExactlyOnceWith('one', {
    name: 'Calendar key', role: 'writer', expiresAt: new Date('2029-01-03T12:00').toISOString(),
  }, expect.any(AbortSignal))
  await screen.findByRole('dialog', { name: 'Секрет нового ключа' })
  await user.keyboard('{Escape}')
  expect(screen.getByRole('combobox', { name: 'Роль' })).toHaveTextContent('Reader')
  expect(screen.getByRole('textbox', { name: 'Действует до' })).toHaveValue('')
})

it('offers all four duration presets and clears invalid text even when the preset value is unchanged', async () => {
  vi.useFakeTimers()
  try {
    vi.setSystemTime(new Date('2028-01-01T12:00:10Z'))
    await act(async () => {
      render(<PersonalApiKeysDialog {...props} open ownerId="one"
        adapter={{ list: vi.fn().mockResolvedValue(oneOwner), create: vi.fn(), rotate: vi.fn(), revoke: vi.fn() }} />)
    })
    for (const days of [7, 30, 90, 365]) {
      const preset = screen.getByRole('button', { name: `На ${days} дн.` })
      fireEvent.click(preset)
      const expiry = screen.getByRole('textbox', { name: 'Действует до' })
      const date = new Date(Date.now() + days * 86_400_000)
      const expected = new Intl.DateTimeFormat('ru', { dateStyle: 'short', timeStyle: 'short' }).format(date).replace(',', '')
      expect(expiry).toHaveValue(expected)
      fireEvent.change(expiry, { target: { value: 'invalid' } })
      fireEvent.blur(expiry)
      expect(expiry).toBeInvalid()
      fireEvent.click(preset)
      expect(screen.getByRole('textbox', { name: 'Действует до' })).toHaveValue(expected)
      expect(screen.getByRole('textbox', { name: 'Действует до' })).toBeValid()
    }
  } finally {
    vi.useRealTimers()
  }
})

it('keeps the typed expiry and open calendar draft during a background owner check', async () => {
  const user = userEvent.setup()
  const response = deferred<typeof oneOwner>()
  const list = vi.fn().mockResolvedValueOnce(oneOwner).mockReturnValueOnce(response.promise)
  const create = vi.fn()
  render(<PersonalApiKeysDialog {...props} open ownerId="one" revalidateOnFocus
    adapter={{ list, create, revoke: vi.fn(), rotate: vi.fn() }} />)
  await screen.findByText(key.name)

  const field = screen.getByLabelText('Действует до')
  fireEvent.change(field, { target: { value: '01.01.2031 12:00' } })
  await user.click(screen.getByRole('button', { name: 'Открыть календарь' }))
  const calendar = within(screen.getByRole('dialog', { name: 'Выбрать дату и время' }))
  const hours = calendar.getByRole('textbox', { name: 'Часы' })
  await user.clear(hours)
  await user.type(hours, '15')

  fireEvent.focus(window)
  expect(list).toHaveBeenCalledTimes(2)
  expect(hours).toHaveFocus()
  expect(hours).toHaveValue('15')
  expect(field).toHaveValue('01.01.2031 12:00')
  expect(screen.getByRole('button', { name: 'Создать ключ' })).toBeDisabled()
  await act(async () => response.resolve(oneOwner))

  expect(hours).toHaveValue('15')
  await user.click(calendar.getByRole('button', { name: 'Применить' }))
  expect((field as HTMLInputElement).value).toMatch(/ 15:/)
  expect(create).not.toHaveBeenCalled()
})

it.each(['503', 'missing', 'different'] as const)('blocks writes after an owner check returns %s', async outcome => {
  const recheck = deferred<{ keys: PersonalApiKey[]; ownerId?: string }>()
  const retryResponse = deferred<typeof oneOwner>()
  const list = vi.fn().mockResolvedValueOnce(oneOwner)
    .mockReturnValueOnce(recheck.promise).mockReturnValueOnce(retryResponse.promise)
    .mockResolvedValue(oneOwner)
  const create = vi.fn().mockResolvedValue({ secret: 'example-issued-value' })
  render(<PersonalApiKeysDialog {...props} open ownerId="one" revalidateOnFocus
    adapter={{ list, create, revoke: vi.fn(), rotate: vi.fn() }} />)
  await screen.findByText(key.name)
  const name = screen.getByLabelText('Имя ключа')
  const expiry = screen.getByLabelText('Действует до')
  const submit = screen.getByRole('button', { name: 'Создать ключ' })
  const form = submit.closest('form')!
  fireEvent.change(name, { target: { value: 'Draft name' } })
  fireEvent.change(expiry, { target: { value: '2029-01-01T12:00' } })
  fireEvent.focus(window)
  expect(submit).toBeDisabled()
  fireEvent.submit(form)

  await act(async () => {
    if (outcome === '503') recheck.reject({ status: 503 })
    else recheck.resolve({ keys: [key], ownerId: outcome === 'different' ? 'two' : undefined })
  })
  expect(submit).toBeDisabled()
  fireEvent.submit(form)
  expect(create).not.toHaveBeenCalled()

  if (outcome === 'different') {
    expect(name).toBeDisabled()
    expect(screen.getByRole('alert')).toHaveTextContent('Владелец ключей изменился')
    expect(screen.queryByRole('button', { name: 'Повторить' })).not.toBeInTheDocument()
    return
  }

  expect(name).toBeEnabled()
  expect(name).toHaveValue('Draft name')
  expect(expiry).toHaveValue('01.01.2029 12:00')
  const retry = screen.getByRole('button', { name: 'Повторить' })
  expect(retry).toBeEnabled()
  fireEvent.click(retry)
  expect(submit).toBeDisabled()
  expect(expiry).toBeEnabled()
  fireEvent.submit(form)
  expect(create).not.toHaveBeenCalled()
  await act(async () => retryResponse.resolve(oneOwner))

  expect(submit).toBeEnabled()
  await act(async () => { fireEvent.submit(form) })
  expect(create).toHaveBeenCalledExactlyOnceWith(
    'one', expect.objectContaining({ name: 'Draft name' }), expect.any(AbortSignal),
  )
})

it('allows writes after a background refresh for an adapter without an owner ID', async () => {
  const list = vi.fn().mockResolvedValue([key])
  const create = vi.fn().mockResolvedValue({ secret: 'example-issued-value' })
  render(<PersonalApiKeysDialog {...props} open revalidateOnFocus
    adapter={{ list, create, revoke: vi.fn(), rotate: vi.fn() }} />)
  await screen.findByText(key.name)
  await act(async () => { fireEvent.focus(window) })
  expect(list).toHaveBeenCalledTimes(2)
  await act(async () => { submitNewKey() })
  expect(create).toHaveBeenCalledExactlyOnceWith('', expect.objectContaining({ name: 'New reports' }), expect.any(AbortSignal))
})

it.each([
  { operation: 'create', action: null, confirmation: null },
  { operation: 'rotate', action: 'Перевыпустить Read reports', confirmation: 'Перевыпустить' },
  { operation: 'revoke', action: 'Отозвать Read reports', confirmation: 'Отозвать' },
] as const)('keeps form fields locked while $operation runs with a refresh queued', async ({ operation, action, confirmation }) => {
  const mutation = deferred<{ secret: string }>()
  const refreshing = deferred<typeof oneOwner>()
  const list = vi.fn().mockResolvedValueOnce(oneOwner).mockReturnValueOnce(refreshing.promise)
  const adapter = { list, create: vi.fn(), rotate: vi.fn(), revoke: vi.fn() }
  adapter[operation].mockReturnValue(mutation.promise)
  render(<PersonalApiKeysDialog {...props} open ownerId="one" revalidateOnFocus adapter={adapter} />)
  await screen.findByText(key.name)

  if (action && confirmation) {
    fireEvent.click(screen.getByRole('button', { name: action }))
    fireEvent.click(screen.getByRole('button', { name: confirmation }))
  } else submitNewKey()
  expect(adapter[operation]).toHaveBeenCalledOnce()

  const fields = [screen.getByLabelText('Имя ключа'), screen.getByLabelText('Действует до'),
    screen.getByRole('button', { name: 'Открыть календарь' })]
  fireEvent.focus(window)
  for (const field of fields) expect(field).toBeDisabled()
  expect(list).toHaveBeenCalledOnce()
  await act(async () => mutation.reject({ status: 400 }))
  expect(list).toHaveBeenCalledTimes(2)
  for (const field of fields) expect(field).toBeEnabled()
  await act(async () => refreshing.resolve(oneOwner))
})

it.each(['503', 'missing'] as const)('locks writes after an early focus and an owner check returning %s', async outcome => {
  const initial = deferred<typeof oneOwner>()
  const recheck = deferred<{ keys: PersonalApiKey[]; ownerId?: string }>()
  const retryResponse = deferred<typeof oneOwner>()
  const list = vi.fn().mockReturnValueOnce(initial.promise)
    .mockReturnValueOnce(recheck.promise).mockReturnValueOnce(retryResponse.promise)
    .mockResolvedValue(oneOwner)
  const create = vi.fn().mockResolvedValue({ secret: 'example-issued-value' })
  render(<PersonalApiKeysDialog {...props} open revalidateOnFocus
    adapter={{ list, create, revoke: vi.fn(), rotate: vi.fn() }} />)

  expect(list.mock.calls.map(([id]) => id)).toEqual([''])
  fireEvent.focus(window)
  expect(list).toHaveBeenCalledOnce()
  await act(async () => initial.resolve({ ownerId: 'one', keys: [] }))
  expect(list.mock.calls.map(([id]) => id)).toEqual(['', 'one'])

  await act(async () => {
    if (outcome === '503') recheck.reject({ status: 503 })
    else recheck.resolve({ keys: [] })
  })
  const name = screen.getByLabelText('Имя ключа')
  const expiry = screen.getByLabelText('Действует до')
  const submit = screen.getByRole('button', { name: 'Создать ключ' })
  const form = submit.closest('form')!
  expect(name).toBeEnabled()
  expect(expiry).toBeEnabled()
  fireEvent.change(name, { target: { value: 'Draft name' } })
  fireEvent.change(expiry, { target: { value: '2029-01-01T12:00' } })
  expect(submit).toBeDisabled()
  fireEvent.submit(form)
  expect(create).not.toHaveBeenCalled()

  fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
  expect(submit).toBeDisabled()
  fireEvent.submit(form)
  expect(create).not.toHaveBeenCalled()
  expect(list.mock.calls.map(([id]) => id)).toEqual(['', 'one', 'one'])
  await act(async () => retryResponse.resolve(oneOwner))

  expect(name).toHaveValue('Draft name')
  expect(expiry).toHaveValue('01.01.2029 12:00')
  expect(submit).toBeEnabled()
  await act(async () => { fireEvent.submit(form) })
  expect(create).toHaveBeenCalledExactlyOnceWith(
    'one',
    { name: 'Draft name', role: 'reader', expiresAt: new Date('2029-01-01T12:00').toISOString() },
    expect.any(AbortSignal),
  )
})

it.each(['one', 'two'])('validates owner IDs in rows during a focus refresh with a second owner %s', async secondOwner => {
  const ownedKey = { ...key, ownerId: 'one' }
  const neighbor = { ...key, id: 'second', name: 'Export jobs', ownerId: secondOwner }
  const list = vi.fn().mockResolvedValueOnce([ownedKey]).mockResolvedValue([ownedKey, neighbor])
  const create = vi.fn().mockResolvedValue({ secret: 'example-issued-value' })
  render(<PersonalApiKeysDialog {...props} open revalidateOnFocus
    adapter={{ list, create, revoke: vi.fn(), rotate: vi.fn() }} />)
  await screen.findByText(key.name)
  await act(async () => { fireEvent.focus(window) })
  expect(list.mock.calls.map(([id]) => id)).toEqual(['', 'one'])

  const submit = screen.getByRole('button', { name: 'Создать ключ' })
  if (secondOwner === 'two') {
    expect(screen.getByRole('alert')).toHaveTextContent('Владелец ключей изменился')
    expect(screen.queryByText(key.name)).not.toBeInTheDocument()
    expect(submit).toBeDisabled()
    fireEvent.submit(submit.closest('form')!)
    expect(create).not.toHaveBeenCalled()
  } else {
    expect(screen.getByText(key.name)).toBeInTheDocument()
    expect(screen.getByText(neighbor.name)).toBeInTheDocument()
    expect(submit).toBeEnabled()
  }
})
