import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { useUIStrings } from '@artefactoo/platform-ui-core/i18n'
import { formatSmartDateTime } from '@artefactoo/platform-ui-core/timezone'
import { Button } from './button'
import { Dialog } from './dialog'
import { SecretRevealDialog } from './secret-reveal-dialog'

export interface PersonalApiKey {
  id: string
  name: string
  role: string
  expiresAt: string
  createdAt?: string
  lastUsedAt?: string | null
  revokedAt?: string | null
  prefix?: string
  ownerId?: string
}

export interface CreatePersonalApiKey {
  name: string
  role: string
  expiresAt: string
}

export interface PersonalApiKeysList {
  keys: readonly PersonalApiKey[]
  ownerId?: string
  allowedRoles?: readonly string[]
  maxExpiresAt?: string
}

interface IssuedPersonalApiKey {
  secret: string
  ownerId?: string
}

export interface PersonalApiKeysAdapter {
  list: (ownerId: string, signal: AbortSignal) => Promise<readonly PersonalApiKey[] | PersonalApiKeysList>
  create: (ownerId: string, input: CreatePersonalApiKey, signal: AbortSignal) => Promise<IssuedPersonalApiKey>
  rotate: (ownerId: string, id: string, signal: AbortSignal) => Promise<IssuedPersonalApiKey>
  revoke: (ownerId: string, id: string, signal: AbortSignal) => Promise<void>
  purge?: (ownerId: string, id: string, options: { expectedCreatedAt?: string; requireInactive: boolean }, signal: AbortSignal) => Promise<void>
}

export interface PersonalApiKeysDialogProps {
  open: boolean
  onClose: () => void
  /** When omitted, the first list request receives an empty ID and can supply the owner. */
  ownerId?: string
  adapter: PersonalApiKeysAdapter
  roles: readonly { value: string; label: string }[]
  /** Latest allowed expiration as an ISO timestamp. Can also come from the list response. */
  maxExpiresAt?: string
  durationDays?: readonly number[]
  revalidateOnFocus?: boolean
}

export function PersonalApiKeysDialog({ open, ...props }: PersonalApiKeysDialogProps) {
  return open ? <PersonalApiKeysContent key={props.ownerId} {...props} /> : null
}

const fieldClass = 'ui-touch-target min-h-9 w-full min-w-0 rounded-md border border-line-strong bg-panel2 px-2 text-sm text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'
const defaultDurationDays = [7, 30, 90, 365]
const dayMs = 86_400_000
const statusLabels = { active: 'apiKeyActive', revoked: 'apiKeyRevoked', expired: 'apiKeyExpired' } as const
const actionLabels = { rotate: 'apiKeyRotate', revoke: 'apiKeyRevoke', purge: 'apiKeyPurge' } as const

type Confirmation = Readonly<Pick<PersonalApiKey, 'id' | 'name' | 'createdAt' | 'expiresAt' | 'revokedAt'> & {
  action: keyof typeof actionLabels
  inactive: boolean
}>

type ActionError = 'apiKeysFailed' | 'apiKeysConflict' | 'apiKeyChanged' | 'apiKeyInvalidExpiration' | 'apiKeyNameTooLong' | 'apiKeyIssueUncertain'

function keyStatus(key: PersonalApiKey) {
  if (key.revokedAt) return 'revoked'
  return Date.parse(key.expiresAt) <= Date.now() ? 'expired' : 'active'
}

function snapshotConfirmation(key: PersonalApiKey, action: Confirmation['action']): Confirmation {
  const { id, name, createdAt, expiresAt, revokedAt } = key
  return { id, name, createdAt, expiresAt, revokedAt, action, inactive: keyStatus(key) !== 'active' }
}

function matchesConfirmation(confirm: Confirmation, key?: PersonalApiKey) {
  return key && key.name === confirm.name && key.createdAt === confirm.createdAt && key.expiresAt === confirm.expiresAt
    && key.revokedAt === confirm.revokedAt && (keyStatus(key) !== 'active') === confirm.inactive
}

function asLocalInput(timestamp: number) {
  const date = new Date(timestamp)
  if (!Number.isFinite(date.getTime())) return undefined
  return new Date(timestamp - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

function asList(result: readonly PersonalApiKey[] | PersonalApiKeysList): PersonalApiKeysList {
  return Array.isArray(result) ? { keys: result } : result as PersonalApiKeysList
}

function PersonalApiKeysContent({
  onClose, ownerId, adapter, roles, maxExpiresAt,
  durationDays = defaultDurationDays, revalidateOnFocus = false,
}: Omit<PersonalApiKeysDialogProps, 'open'>) {
  const { t, locale } = useUIStrings()
  const formId = useId()
  const [keys, setKeys] = useState<readonly PersonalApiKey[] | null>(null)
  const [limits, setLimits] = useState<Pick<PersonalApiKeysList, 'allowedRoles' | 'maxExpiresAt'>>({})
  const [secret, setSecret] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [expiresAtInput, setExpiresAtInput] = useState('')
  const [busy, setBusy] = useState(true)
  const [revision, setRevision] = useState(0)
  const [revalidatingOwner, setRevalidatingOwner] = useState(false)
  const [ownerChanged, setOwnerChanged] = useState(false)
  const [listError, setListError] = useState(false)
  const [actionError, setActionError] = useState<ActionError | null>(null)
  const [confirm, setConfirm] = useState<Confirmation | null>(null)
  const confirmRef = useRef<Confirmation | null>(null)
  const pendingRevalidateRef = useRef(false)
  const noticeRef = useRef<HTMLDivElement>(null)
  const request = useRef<AbortController | null>(null)
  const adapterRef = useRef(adapter)
  const expectedOwner = useRef(ownerId || undefined)
  const ownerInvalid = useRef(false)
  const serverMax = limits.maxExpiresAt
  const maximum = Math.min(Date.parse(maxExpiresAt ?? serverMax ?? ''), Date.parse(serverMax ?? maxExpiresAt ?? ''))
  const maxInput = asLocalInput(maximum)
  const allowedRoles = roles.filter(({ value }) => limits.allowedRoles?.includes(value) ?? true)
  const durations = [...new Set(durationDays)].filter(days => Number.isInteger(days) && days > 0 && Date.now() + days * dayMs <= maximum)
  const blocked = busy || ownerChanged

  useLayoutEffect(() => { adapterRef.current = adapter }, [adapter])
  useLayoutEffect(() => { confirmRef.current = confirm }, [confirm])

  const scheduleList = useCallback(() => {
    setBusy(true)
    setRevision(value => value + 1)
  }, [])

  const finishRequest = useCallback((controller: AbortController, refresh = false) => {
    if (controller.signal.aborted) return
    request.current = null
    if (!ownerInvalid.current && (refresh || pendingRevalidateRef.current)) {
      if (refresh) setKeys(null)
      scheduleList()
    } else {
      setBusy(false)
    }
  }, [scheduleList])

  const validateOwner = useCallback((responseOwner?: string) => {
    if (responseOwner === undefined) return true
    if (expectedOwner.current === undefined) expectedOwner.current = responseOwner
    if (expectedOwner.current === responseOwner) return true
    ownerInvalid.current = true
    setOwnerChanged(true)
    setSecret(null)
    setConfirm(null)
    setName('')
    setKeys(null)
    setActionError(null)
    return false
  }, [])

  const reloadKeys = useCallback(async (background = false) => {
    if (request.current || ownerInvalid.current) return false
    const controller = new AbortController()
    request.current = controller
    pendingRevalidateRef.current = false
    setBusy(true)
    setListError(false)
    if (!background) setKeys(null)
    try {
      const result = asList(await adapterRef.current.list(expectedOwner.current ?? '', controller.signal))
      if (controller.signal.aborted) return false
      if (!validateOwner(result.ownerId) || result.keys.some(key => !validateOwner(key.ownerId))) return false
      const snapshot = confirmRef.current
      if (snapshot && !matchesConfirmation(snapshot, result.keys.find(key => key.id === snapshot.id))) {
        setConfirm(null)
        setActionError('apiKeyChanged')
      }
      // An in-flight response cannot unlock a secret after focus has returned.
      if (pendingRevalidateRef.current) return false
      setLimits({ allowedRoles: result.allowedRoles?.slice(), maxExpiresAt: result.maxExpiresAt })
      setKeys(result.keys)
      setRevalidatingOwner(false)
      return true
    } catch {
      if (!controller.signal.aborted && !pendingRevalidateRef.current) {
        setListError(true)
        setKeys(null)
        setConfirm(null)
      }
      return false
    } finally {
      finishRequest(controller)
    }
  }, [finishRequest, validateOwner])

  useEffect(() => {
    // The parent can update its adapter when the mutation resolves.
    void reloadKeys(true)
  }, [reloadKeys, revision])

  useLayoutEffect(() => () => {
    request.current?.abort()
    request.current = null
  }, [])

  useLayoutEffect(() => {
    if (!revalidateOnFocus) return
    const revalidate = () => {
      if (document.visibilityState !== 'visible' || ownerInvalid.current) return
      pendingRevalidateRef.current = true
      setRevalidatingOwner(true)
      if (!request.current) scheduleList()
    }
    window.addEventListener('focus', revalidate)
    document.addEventListener('visibilitychange', revalidate)
    return () => {
      window.removeEventListener('focus', revalidate)
      document.removeEventListener('visibilitychange', revalidate)
    }
  }, [scheduleList, revalidateOnFocus])

  useLayoutEffect(() => {
    if (actionError) noticeRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [actionError])

  const run = async (operation: (owner: string, signal: AbortSignal) => Promise<IssuedPersonalApiKey | void>, issue = false) => {
    if (request.current || ownerInvalid.current) return false
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setActionError(null)
    let refresh = false
    try {
      const result = await operation(expectedOwner.current ?? '', controller.signal)
      if (controller.signal.aborted || (result && !validateOwner(result.ownerId))) return false
      setConfirm(null)
      if (result) setSecret(result.secret)
      refresh = true
      return true
    } catch (error) {
      if (controller.signal.aborted) return false
      const status = typeof error === 'object' && error !== null && 'status' in error ? error.status : undefined
      if (status === 409) {
        setConfirm(null)
        setActionError('apiKeysConflict')
        refresh = true
      } else {
        const uncertain = issue && (typeof status !== 'number' || status === 0 || status >= 500)
        setActionError(uncertain ? 'apiKeyIssueUncertain' : 'apiKeysFailed')
      }
      return false
    } finally {
      finishRequest(controller, refresh)
    }
  }

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (blocked || request.current) return
    const form = event.currentTarget
    const values = new FormData(form)
    const trimmed = name.trim()
    const role = String(values.get('role') ?? '')
    const expires = new Date(expiresAtInput)
    const timestamp = expires.getTime()
    if (!trimmed || !allowedRoles.some(item => item.value === role)) return
    if (Array.from(trimmed).length > 128) {
      setActionError('apiKeyNameTooLong')
      return
    }
    if (!Number.isFinite(maximum) || !(timestamp > Date.now() && timestamp <= maximum)) {
      setActionError('apiKeyInvalidExpiration')
      return
    }
    if (await run((owner, signal) => adapter.create(owner, { name: trimmed, role, expiresAt: expires.toISOString() }, signal), true)) {
      form.reset()
      setName('')
      setExpiresAtInput('')
    }
  }

  const runConfirmation = () => {
    if (!confirm || blocked || request.current) return
    setConfirm(null)
    const { id, action, createdAt, inactive } = confirm
    if (!matchesConfirmation(confirm, keys?.find(item => item.id === id))) {
      setActionError('apiKeyChanged')
      return
    }
    if (action === 'purge') {
      const purge = adapter.purge
      if (purge) void run((owner, signal) => purge(owner, id, {
        ...(createdAt !== undefined ? { expectedCreatedAt: createdAt } : {}),
        requireInactive: inactive,
      }, signal))
    } else {
      void run((owner, signal) => adapter[action](owner, id, signal))
    }
  }

  const confirmationMessage = confirm && (confirm.action === 'purge'
    ? (confirm.inactive ? 'apiKeyPurgeInactiveConfirm' : 'apiKeyPurgeActiveConfirm')
    : (confirm.action === 'rotate' ? 'apiKeyRotateConfirm' : 'apiKeyRevokeConfirm'))

  const date = (timestamp: string) => <time dateTime={timestamp}>{formatSmartDateTime(timestamp, { locale })}</time>
  const createNotice = actionError === 'apiKeyIssueUncertain' || actionError === 'apiKeyNameTooLong' || actionError === 'apiKeyInvalidExpiration'
  const actionNotice = actionError && (
    <div ref={noticeRef} className="space-y-2">
      <p role="alert" className={'text-sm ' + (actionError === 'apiKeyIssueUncertain' ? 'text-warn' : 'text-[var(--danger-text)]')}>{t(actionError)}</p>
      {actionError === 'apiKeyIssueUncertain' && (
        <Button variant="outline" size="sm" disabled={blocked} onClick={async () => {
          if (await reloadKeys()) setActionError(null)
        }}>{t('apiKeysCheckList')}</Button>
      )}
    </div>
  )

  return (
    <>
      <Dialog open onClose={onClose} title={t('apiKeys')} size="default">
        <div className="space-y-4">
          {ownerChanged && <p role="alert" className="text-sm text-[var(--danger-text)]">{t('apiKeysOwnerChanged')}</p>}
          {listError && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <p role="alert" className="text-[var(--danger-text)]">{t('apiKeysLoadFailed')}</p>
              <Button variant="outline" size="sm" disabled={blocked} onClick={() => void reloadKeys()}>{t('retry')}</Button>
            </div>
          )}
          {!createNotice && actionNotice}
          {!keys && busy && <p role="status" className="text-sm text-muted">{t('loading')}</p>}
          {keys?.length === 0 && <p className="text-sm text-muted">{t('apiKeysEmpty')}</p>}
          {keys && keys.length > 0 && (
            <ul aria-label={t('apiKeys')} className="divide-y divide-line border-y border-line">
              {keys.map(key => {
                const status = keyStatus(key)
                return (
                  <li key={key.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0 flex-1 basis-36 [overflow-wrap:anywhere]">
                      <p className="text-sm font-medium">{key.name}</p>
                      <p className="text-xs text-muted">
                        {roles.find(role => role.value === key.role)?.label ?? key.role}{' · '}{t(statusLabels[status])}
                        {key.prefix && <> · <code>{key.prefix}</code></>}
                      </p>
                      <dl className="mt-1 text-xs text-muted">
                        {key.createdAt && <div><dt className="inline">{t('apiKeyCreatedAt')}: </dt><dd className="inline">{date(key.createdAt)}</dd></div>}
                        <div><dt className="inline">{t('apiKeyExpiration')}: </dt><dd className="inline">{date(key.expiresAt)}</dd></div>
                        {key.lastUsedAt !== undefined && <div><dt className="inline">{t('apiKeyLastUsedAt')}: </dt><dd className="inline">{key.lastUsedAt ? date(key.lastUsedAt) : t('apiKeyNeverUsed')}</dd></div>}
                      </dl>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <Button size="sm" variant="outline" aria-label={t('apiKeyRotateNamed', { name: key.name })} disabled={blocked} onClick={() => setConfirm(snapshotConfirmation(key, 'rotate'))}>{t('apiKeyRotate')}</Button>
                      <Button size="sm" variant="ghost" aria-label={t('apiKeyRevokeNamed', { name: key.name })} disabled={blocked} onClick={() => setConfirm(snapshotConfirmation(key, 'revoke'))}>{t('apiKeyRevoke')}</Button>
                      {adapter.purge && <Button size="sm" variant="outline" aria-label={t('apiKeyPurgeNamed', { name: key.name })} disabled={blocked} onClick={() => setConfirm(snapshotConfirmation(key, 'purge'))}>{t('apiKeyPurge')}</Button>}
                    </div>
                    {confirm?.id === key.id && confirmationMessage && (
                      <div role="group" aria-labelledby={formId + '-confirmation'} className="basis-full rounded-md border border-line-strong p-3 text-sm [overflow-wrap:anywhere]">
                        <p id={formId + '-confirmation'}>{t(confirmationMessage, { name: confirm.name })}</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Button variant="danger" size="sm" disabled={blocked} onClick={runConfirmation}>{t(actionLabels[confirm.action])}</Button>
                          <Button variant="ghost" size="sm" onClick={() => setConfirm(null)}>{t('cancel')}</Button>
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
          <form onSubmit={create} aria-labelledby={formId}>
            <fieldset disabled={blocked} className="space-y-3">
              <legend id={formId} className="mb-3 text-sm font-semibold">{t('apiKeyCreate')}</legend>
              <label className="block space-y-1 text-sm">
                <span>{t('apiKeyName')}</span>
                <input name="name" className={fieldClass} value={name} onChange={event => {
                  setName(event.target.value)
                  if (actionError === 'apiKeyNameTooLong') setActionError(null)
                }} required />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block min-w-0 space-y-1 text-sm">
                  <span>{t('apiKeyRole')}</span>
                  <select name="role" className={fieldClass} required>
                    {allowedRoles.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <label className="block min-w-0 space-y-1 text-sm">
                  <span>{t('apiKeyExpiration')}</span>
                  <input type="datetime-local" name="expiresAt" className={fieldClass} max={maxInput} value={expiresAtInput} onChange={event => setExpiresAtInput(event.target.value)} required />
                </label>
              </div>
              {durations.length > 0 && (
                <div role="group" aria-label={t('apiKeyDurationPresets')} className="flex flex-wrap gap-1">
                  {durations.map(days => (
                    <Button key={days} size="sm" variant="outline" onClick={() => setExpiresAtInput(asLocalInput(Date.now() + days * dayMs) ?? '')}>{t('apiKeyDurationDays', { days })}</Button>
                  ))}
                </div>
              )}
              {createNotice && actionNotice}
              <Button type="submit" disabled={blocked || !allowedRoles.length || !maxInput || maximum <= Date.now()}>{t('apiKeyCreate')}</Button>
            </fieldset>
          </form>
        </div>
      </Dialog>
      <SecretRevealDialog
        open={secret !== null}
        onClose={() => setSecret(null)}
        title={t('apiKeySecret')}
        value={revalidatingOwner ? null : secret}
        accessDisabled={revalidatingOwner}
        warning={revalidatingOwner ? (
          listError ? (
            <div className="space-y-2">
              <p role="alert">{t('apiKeysLoadFailed')}</p>
              <Button variant="outline" size="sm" disabled={busy} onClick={() => void reloadKeys(true)}>{t('retry')}</Button>
            </div>
          ) : <p role="status">{t('apiKeysRevalidatingOwner')}</p>
        ) : t('apiKeySecretWarning')}
        maskedByDefault
      />
    </>
  )
}
