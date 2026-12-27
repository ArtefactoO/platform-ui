import { useEffect } from 'react'
import { glowByTheme, watchBrandImage, type BrandArtworkOptions } from './themed-brand-renderer'

export interface UseThemedFaviconOptions extends BrandArtworkOptions {
  size?: number
  tightCrop?: number
  throttleMs?: number
}

const STATIC_ICON_SELECTOR = 'link[rel="icon"]:not([data-pui-themed-favicon]), link[rel="shortcut icon"]:not([data-pui-themed-favicon])'

export function syncThemedFavicon({
  size = 64,
  tightCrop = 0.05,
  throttleMs = 120,
  ...artwork
}: UseThemedFaviconOptions): () => void {
  if (typeof document === 'undefined') return () => {}
  const doc = document
  let ownedLink: HTMLLinkElement | undefined
  let suspendedLinks: HTMLLinkElement[] = []
  let suspended = false

  const disconnect = watchBrandImage(doc, artwork, { size, tightCrop, throttleMs, canvasGlow: true }, result => {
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

export function useThemedFavicon({
  baseSrc,
  accentSrc,
  accentToken,
  desaturate,
  glow,
  size,
  tightCrop,
  throttleMs,
}: UseThemedFaviconOptions): void {
  const { dark, light, radius } = glowByTheme(glow)
  useEffect(() => syncThemedFavicon({
    baseSrc, accentSrc, accentToken, desaturate, size, tightCrop, throttleMs,
    glow: { intensity: { dark, light }, radius },
  }), [baseSrc, accentSrc, accentToken, desaturate, size, tightCrop, throttleMs, dark, light, radius])
}
