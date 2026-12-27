import { useEffect, useRef, useState } from 'react'
import { glowByTheme, watchBrandImage, type BrandArtworkOptions } from './themed-brand-renderer'

export type { BrandGlowConfig } from './themed-brand-renderer'

export interface ThemedBrandMarkProps extends BrandArtworkOptions {
  fallbackSrc?: string
  alt?: string
  size?: number
  className?: string
}

export function ThemedBrandMark({
  baseSrc,
  accentSrc,
  fallbackSrc,
  alt = '',
  size = 32,
  className,
  accentToken,
  desaturate,
  glow,
}: ThemedBrandMarkProps) {
  const image = useRef<HTMLImageElement>(null)
  const [rendered, setRendered] = useState<{
    png: string
    glowColor?: string
    glowRadius: number
    baseSrc: string
    accentSrc?: string
  }>()
  const { dark, light, radius } = glowByTheme(glow)

  useEffect(() => {
    const element = image.current
    if (!element) return
    const doc = element.ownerDocument
    const pixels = size * (doc.defaultView?.devicePixelRatio || 1)
    return watchBrandImage(
      doc,
      { baseSrc, accentSrc, accentToken, desaturate, glow: { intensity: { dark, light }, radius } },
      { size: pixels, element, canvasGlow: false },
      result => setRendered(result ? { ...result, baseSrc, accentSrc } : undefined),
    )
  }, [baseSrc, accentSrc, accentToken, desaturate, size, className, dark, light, radius])

  const active = rendered?.baseSrc === baseSrc && rendered.accentSrc === accentSrc ? rendered : undefined
  const filter = active?.glowColor && active.glowRadius > 0
    ? `drop-shadow(0 0 ${active.glowRadius}px ${active.glowColor})`
    : undefined

  return (
    <img
      ref={image}
      src={active?.png ?? fallbackSrc ?? baseSrc}
      alt={alt}
      width={size}
      height={size}
      className={className}
      style={filter ? { filter } : undefined}
      onError={active ? () => setRendered(undefined) : undefined}
    />
  )
}
