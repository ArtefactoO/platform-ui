import { useEffect } from 'react'
import { glowByTheme, watchBrandImage, type BrandArtworkOptions } from './themed-brand-renderer'

import type { StatusTone } from './status-badge'

export interface FaviconBadge {
  count?: number
  tone?: StatusTone
  dot?: boolean
}

export interface UseThemedFaviconOptions extends BrandArtworkOptions {
  size?: number
  tightCrop?: number
  throttleMs?: number
  badge?: FaviconBadge | null
}

const badgeTokens = { danger: '--danger', warning: '--warn', success: '--ok', info: '--accent', neutral: '--muted' }

const STATIC_ICON_SELECTOR = 'link[rel="icon"]:not([data-pui-themed-favicon]), link[rel="shortcut icon"]:not([data-pui-themed-favicon])'

export function syncThemedFavicon({
  size = 64,
  tightCrop = 0.05,
  throttleMs = 120,
  badge,
  ...artwork
}: UseThemedFaviconOptions): () => void {
  if (typeof document === 'undefined') return () => {}
  const doc = document
  let ownedLink: HTMLLinkElement | undefined
  let suspendedLinks: HTMLLinkElement[] = []
  let suspended = false

  const badgeToken = (badge?.dot || (badge?.count ?? 0) > 0) ? badgeTokens[badge?.tone ?? 'info'] : undefined
  const disconnect = watchBrandImage(doc, artwork, { size, tightCrop, throttleMs, badgeToken }, result => {
    const png = result?.png
    if (!png) return

    if (!suspended) {
      suspended = true
      suspendedLinks = Array.from(doc.head.querySelectorAll<HTMLLinkElement>(STATIC_ICON_SELECTOR))
      for (const staticLink of suspendedLinks) staticLink.remove()
    }

    const existing = ownedLink ?? doc.head.querySelector<HTMLLinkElement>('link[rel="icon"][data-pui-themed-favicon]')
    if (existing?.href === png) return

    // Replace the <link> node so browsers that cache tab icons by element/sizes repaint reliably.
    const next = doc.createElement('link')
    next.rel = 'icon'
    next.type = 'image/png'
    next.setAttribute('sizes', `${size}x${size}`)
    next.dataset.puiThemedFavicon = ''
    next.href = png
    if (existing) {
      existing.replaceWith(next)
    } else {
      doc.head.append(next)
    }
    ownedLink = next
  })

  return () => {
    disconnect()
    ownedLink?.remove()
    ownedLink = undefined
    for (const staticLink of suspendedLinks) {
      if (!staticLink.isConnected) doc.head.append(staticLink)
    }
    suspendedLinks = []
    suspended = false
  }
}

export function useThemedFavicon(options: UseThemedFaviconOptions): void {
  useFavicon(options)
}

function useFavicon(options?: UseThemedFaviconOptions) {
  const { baseSrc, accentSrc, accentToken, desaturate, glow, size, tightCrop, throttleMs, badge } = options ?? {}
  const { dark, light, radius } = glowByTheme(glow)
  const dot = badge?.dot || (badge?.count ?? 0) > 0
  const tone = dot ? badge?.tone : undefined
  useEffect(() => {
    if (!baseSrc) return
    return syncThemedFavicon({
      baseSrc, accentSrc, accentToken, desaturate, size, tightCrop, throttleMs,
      badge: { dot, tone },
      glow: { intensity: { dark, light }, radius },
    })
  }, [baseSrc, accentSrc, accentToken, desaturate, size, tightCrop, throttleMs, dark, light, radius, dot, tone])
}

export interface UseTabBadgeOptions {
  count: number
  tone?: StatusTone
  baseTitle: string
  favicon?: Omit<UseThemedFaviconOptions, 'badge'>
}

export function useTabBadge({ count, tone, baseTitle, favicon }: UseTabBadgeOptions): void {
  useEffect(() => {
    if (typeof document === 'undefined') return
    const doc = document
    doc.title = count > 0 ? `(${count > 99 ? '99+' : count}) ${baseTitle}` : baseTitle
    return () => { doc.title = baseTitle }
  }, [count, baseTitle])
  useFavicon(favicon ? { ...favicon, badge: { count, tone } } : undefined)
}
