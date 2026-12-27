import { useState } from 'react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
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
    list: vi.fn().mockResolvedValue([key]),
    create: vi.fn().mockResolvedValue({ secret: 'example-issued-value' }),
    rotate: vi.fn(),
    revoke: vi.fn(),
  }
  const { rerender } = render(<PersonalApiKeysDialog {...props} open ownerId="one" adapter={adapter} />)
  expect(await screen.findByText('Read reports')).toBeInTheDocument()
  await user.type(screen.getByLabelText('Имя ключа'), 'New reports')
  const expiry = screen.getByLabelText('Действует до')
  fireEvent.change(expiry, { target: { value: '2000-01-01T12:00' } })
  await user.click(screen.getByRole('button', { name: 'Создать ключ' }))
  expect(adapter.create).not.toHaveBeenCalled()
  expect(screen.getByRole('alert')).toHaveTextContent('Укажите будущую дату')
  fireEvent.change(expiry, { target: { value: '2029-01-01T12:00' } })
  await user.click(screen.getByRole('button', { name: 'Создать ключ' }))
  const reveal = await screen.findByRole('dialog', { name: 'Секрет нового ключа' })
  expect(screen.queryByText('example-issued-value')).not.toBeInTheDocument()
  await user.click(within(reveal).getByRole('button', { name: 'Показать значение' }))
  expect(within(reveal).getByText('example-issued-value')).toBeInTheDocument()
  rerender(<PersonalApiKeysDialog {...props} open ownerId="two" adapter={adapter} />)
  expect(screen.queryByText('example-issued-value')).not.toBeInTheDocument()
  expect(screen.queryByRole('dialog', { name: 'Секрет нового ключа' })).not.toBeInTheDocument()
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
  await user.click(screen.getByRole('button', { name: 'Создать ключ' }))
  expect(screen.getByText('Укажите будущую дату в пределах разрешенного срока.')).toBeInTheDocument()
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
  const purge = vi.fn().mockRejectedValueOnce({ status: 409 }).mockResolvedValueOnce(undefined)
  const list = vi.fn().mockResolvedValue([key, revoked])
  render(<PersonalApiKeysDialog {...props} open ownerId="one" adapter={{ list, purge, create: vi.fn(), rotate: vi.fn(), revoke: vi.fn() }} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Удалить Read reports' }))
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
  expect(screen.queryByRole('option', { name: 'Writer' })).not.toBeInTheDocument()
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

it('hides an already revealed secret while a newer owner check waits for an older list', async () => {
  const older = deferred<typeof oneOwner>()
  const newer = deferred<typeof oneOwner>()
  const list = vi.fn().mockResolvedValueOnce(oneOwner).mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise)
  const create = vi.fn().mockResolvedValue({ secret: 'example-issued-value', ownerId: 'one' })
  render(<PersonalApiKeysDialog {...props} open ownerId="one" revalidateOnFocus
    adapter={{ list, create, revoke: vi.fn(), rotate: vi.fn() }} />)
  await screen.findByText(key.name)
  submitNewKey()
  await waitFor(() => expect(list).toHaveBeenCalledTimes(2))
  fireEvent.click(within(revealDialog()).getByRole('button', { name: 'Показать значение' }))
  expect(within(revealDialog()).getByText('example-issued-value')).toBeInTheDocument()

  fireEvent.focus(window)
  fireEvent(document, new Event('visibilitychange'))
  expectSecretLocked()
  expect(list).toHaveBeenCalledTimes(2)
  await act(async () => older.resolve(oneOwner))
  expect(list).toHaveBeenCalledTimes(3)
  expectSecretLocked()
  await act(async () => newer.resolve({ ownerId: 'two', keys: [] }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Владелец ключей изменился')
  expect(screen.queryByRole('dialog', { name: 'Секрет нового ключа' })).not.toBeInTheDocument()
  expect(screen.getByLabelText('Имя ключа')).toHaveValue('')
  expect(screen.getByRole('button', { name: 'Создать ключ' })).toBeDisabled()
  expect(list).toHaveBeenCalledTimes(3)
  expect(create).toHaveBeenCalledOnce()
})

it.each(['one', 'two'])('checks owner %s after focus returns during creation and keeps the secret locked on list failure', async owner => {
  const issue = deferred<{ secret: string; ownerId: string }>()
  const checking = deferred<typeof oneOwner>()
  const list = vi.fn().mockResolvedValueOnce(oneOwner).mockReturnValueOnce(checking.promise)
    .mockResolvedValueOnce({ ...oneOwner, ownerId: owner })
  const create = vi.fn().mockReturnValue(issue.promise)
  render(<PersonalApiKeysDialog {...props} open ownerId="one" revalidateOnFocus
    adapter={{ list, create, revoke: vi.fn(), rotate: vi.fn() }} />)
  await screen.findByText(key.name)
  submitNewKey()
  expect(create).toHaveBeenCalledOnce()
  fireEvent.focus(window)
  await act(async () => issue.resolve({ secret: 'example-issued-value', ownerId: 'one' }))
  expect(list).toHaveBeenCalledTimes(2)
  expectSecretLocked()

  await act(async () => checking.reject(new Error('Unavailable')))
  expectSecretLocked()
  expect(within(revealDialog()).getByRole('alert')).toHaveTextContent('Не удалось загрузить список ключей')
  fireEvent.click(within(revealDialog()).getByRole('button', { name: 'Повторить' }))
  if (owner === 'one') {
    const reveal = revealDialog()
    await waitFor(() => expect(within(reveal).getByRole('button', { name: 'Показать значение' })).toBeEnabled())
    expect(within(reveal).getByRole('button', { name: 'Копировать значение' })).toBeEnabled()
    fireEvent.click(within(reveal).getByRole('button', { name: 'Показать значение' }))
    expect(within(reveal).getByText('example-issued-value')).toBeInTheDocument()
  } else {
    expect(await screen.findByRole('alert')).toHaveTextContent('Владелец ключей изменился')
    expect(screen.queryByText('example-issued-value')).not.toBeInTheDocument()
  }
  expect(list).toHaveBeenCalledTimes(3)
  expect(create).toHaveBeenCalledOnce()
})

it.each([true, false])('rejects a mutated row with the original array identity (list refresh: %s)', async refresh => {
  const cachedKey = { ...key, createdAt: '2026-01-03T11:00:00Z' }
  const cachedKeys = [cachedKey]
  const list = vi.fn().mockResolvedValue(cachedKeys)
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
      list: async () => { list(keys); return keys },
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
  const list = vi.fn().mockResolvedValueOnce({ keys: [key], allowedRoles: ['reader'], maxExpiresAt: '2029-03-01T12:00' })
    .mockRejectedValueOnce(new Error('Unavailable'))
    .mockResolvedValueOnce({ keys: [key], allowedRoles: ['writer'], maxExpiresAt: '2029-06-01T12:00' })
  render(<PersonalApiKeysDialog {...props} open ownerId="one" revalidateOnFocus
    roles={[...props.roles, { value: 'writer', label: 'Writer' }]}
    adapter={{ list, create: vi.fn(), revoke: vi.fn(), rotate: vi.fn() }} />)
  await screen.findByText(key.name)
  fireEvent.focus(window)
  const retry = await screen.findByRole('button', { name: 'Повторить' })
  expect(retry).toBeEnabled()
  expect(screen.queryByRole('option', { name: 'Writer' })).not.toBeInTheDocument()
  expect(screen.getByLabelText('Действует до')).toHaveAttribute('max', '2029-03-01T12:00')
  fireEvent.click(retry)
  expect(await screen.findByRole('option', { name: 'Writer' })).toBeInTheDocument()
  expect(screen.queryByRole('option', { name: 'Reader' })).not.toBeInTheDocument()
  expect(screen.getByLabelText('Действует до')).toHaveAttribute('max', '2029-06-01T12:00')
})
