import { useState, type ReactNode } from 'react'
import type { AppSwitcherItem } from './app-switcher'

export interface RuntimeAppConfig {
  id: string
  name: string
  url: string
  description?: string
}

export interface CreateAppSwitcherItemsOptions {
  apps: readonly RuntimeAppConfig[]
  currentId: string
  currentIcon: ReactNode
  fallbackIcons?: Readonly<Record<string, ReactNode>>
  defaultIcon?: ReactNode
  iconPath?: string
}

export interface RemoteAppIconProps {
  src: string
  fallback?: ReactNode
}

const failedIcons = new Map<string, number>()
const failedIconLimit = 128
const failedIconTtlMs = 5 * 60 * 1000

export function clearRemoteAppIconFailures() {
  failedIcons.clear()
}

export function RemoteAppIcon(props: RemoteAppIconProps) {
  return <RemoteImage key={props.src} {...props} />
}

function RemoteImage({ src, fallback }: RemoteAppIconProps) {
  const [failed, setFailed] = useState(() => (failedIcons.get(src) ?? 0) > Date.now())
  if (failed || !src) return fallback ?? null
  return <img src={src} alt="" width={24} height={24} loading="lazy" className="object-contain" onError={() => {
    failedIcons.set(src, Date.now() + failedIconTtlMs)
    if (failedIcons.size > failedIconLimit) {
      const oldest = failedIcons.keys().next()
      if (!oldest.done) failedIcons.delete(oldest.value)
    }
    setFailed(true)
  }} />
}

export function createAppSwitcherItems({ apps, currentId, currentIcon, fallbackIcons, defaultIcon, iconPath = '/app-icon.png' }: CreateAppSwitcherItemsOptions): AppSwitcherItem[] {
  return apps.map(({ id, name, url, description }) => ({
    id,
    name,
    href: url,
    description,
    current: id === currentId,
    icon: id === currentId ? currentIcon : (
      <RemoteAppIcon src={`${url.replace(/\/$/, '')}${iconPath}`} fallback={fallbackIcons?.[id] ?? defaultIcon} />
    ),
  }))
}
