export interface BrandGlowConfig {
  intensity?: number | { dark?: number; light?: number }
  radius?: number
}

export interface BrandArtworkOptions {
  baseSrc: string
  accentSrc?: string
  accentToken?: string
  desaturate?: number
  glow?: BrandGlowConfig
}

interface BrandAppearance {
  color: string
  rgb: Uint8ClampedArray
  theme: string
  intensity: number
  radius: number
  badgeColor?: string
  badgeOutline?: string
}

const themeAttributes = ['data-theme', 'data-palette', 'data-contrast', 'style']
const imageCache = new WeakMap<Document, Map<string, Promise<HTMLImageElement>>>()
const pngCache = new WeakMap<Document, Map<string, Promise<string>>>()

function cached<T>(
  cache: WeakMap<Document, Map<string, Promise<T>>>,
  doc: Document,
  key: string,
  limit: number,
  create: () => Promise<T>,
): Promise<T> {
  const entries = cache.get(doc) ?? new Map<string, Promise<T>>()
  cache.set(doc, entries)
  const value = entries.get(key)
  if (value) {
    entries.delete(key)
    entries.set(key, value)
    return value
  }

  const pending = create()
  entries.set(key, pending)
  if (entries.size > limit) entries.delete(entries.keys().next().value!)
  void pending.catch(() => {
    if (entries.get(key) === pending) entries.delete(key)
  })
  return pending
}

function loadLayer(doc: Document, src: string) {
  return cached(imageCache, doc, src, 24, () => new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new doc.defaultView!.Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  }))
}

function canvasContext(doc: Document, size: number, readPixels = false) {
  const canvas = doc.createElement('canvas')
  canvas.width = canvas.height = size
  return canvas.getContext?.('2d', readPixels ? { willReadFrequently: true } : undefined)
}

function clamp(value: number | undefined, min: number, max: number, fallback: number) {
  return value !== undefined && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback
}

function readColor(context: CanvasRenderingContext2D, color: string) {
  context.clearRect(0, 0, 1, 1)
  context.fillStyle = 'transparent'
  context.fillStyle = color
  context.fillRect(0, 0, 1, 1)
  return context.getImageData(0, 0, 1, 1).data
}

function styleNumber(styles: CSSStyleDeclaration, name: string, pixels = false) {
  const value = styles.getPropertyValue(name).trim()
  const number = pixels ? value.replace(/px$/i, '') : value
  return number ? Number(number) : undefined
}

export function glowByTheme(glow?: BrandGlowConfig) {
  const { intensity, radius } = glow ?? {}
  return typeof intensity === 'number'
    ? { dark: intensity, light: intensity, radius }
    : { dark: intensity?.dark, light: intensity?.light, radius }
}

function softenAccent(rgb: Uint8ClampedArray, amount: number) {
  const gray = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
  return Array.from(rgb.subarray(0, 3), channel => channel + (gray - channel) * amount)
}

function tintLayer(context: CanvasRenderingContext2D, size: number, color: number[]) {
  const pixels = context.getImageData(0, 0, size, size)
  const { data } = pixels
  for (let offset = 0; offset < data.length; offset += 4) {
    if (!data[offset + 3]) continue
    const lightness = (0.2126 * data[offset] + 0.7152 * data[offset + 1] + 0.0722 * data[offset + 2]) / 255
    for (let channel = 0; channel < 3; channel++) {
      const midpoint = color[channel]
      data[offset + channel] = lightness <= 0.5
        ? midpoint * lightness * 2
        : midpoint + (255 - midpoint) * (lightness * 2 - 1)
    }
  }
  context.putImageData(pixels, 0, 0)
}

export interface BrandRenderResult {
  png: string
  glowColor?: string
  glowRadius: number
}

function renderBrand(
  doc: Document,
  { baseSrc, accentSrc, desaturate }: BrandArtworkOptions,
  appearance: BrandAppearance,
  size: number,
  crop: number,
  canvasGlow: boolean,
) {
  const { rgb, color, theme, intensity, radius, badgeColor, badgeOutline } = appearance
  const muted = clamp(desaturate, 0, 1, 0.2)
  const key = JSON.stringify([baseSrc, accentSrc, color, theme, size, canvasGlow ? intensity : 0, canvasGlow ? radius : 0, muted, crop, badgeColor, badgeOutline])
  return cached(pngCache, doc, key, 64, async () => {
    const [base, accent] = await Promise.all([
      loadLayer(doc, baseSrc),
      accentSrc ? loadLayer(doc, accentSrc) : undefined,
    ])
    const output = canvasContext(doc, size)
    if (!output) throw new Error('Canvas 2D context is unavailable')

    const side = size / (1 - 2 * crop)
    const scale = side / Math.max(base.naturalWidth, base.naturalHeight)
    const width = base.naturalWidth * scale
    const height = base.naturalHeight * scale
    const x = (size - width) / 2
    const y = (size - height) / 2
    const accentColor = softenAccent(rgb, muted)

    if (canvasGlow && intensity > 0 && radius > 0) {
      output.save()
      // Keep canvas glow within safe bounds for favicon bitmaps.
      const safeRadius = Math.min(radius, 4.5)
      output.shadowBlur = safeRadius * size / 32
      output.shadowColor = `rgba(${rgb.subarray(0, 3).join(', ')}, ${intensity * rgb[3] / 255})`
      // Draw the source beyond the canvas and move its shadow back into view.
      output.shadowOffsetX = side * 2
      output.drawImage(base, x - output.shadowOffsetX, y, width, height)
      output.restore()
    }
    output.drawImage(base, x, y, width, height)

    if (accent) {
      const layer = canvasContext(doc, size, true)
      if (!layer) throw new Error('Canvas 2D context is unavailable')
      layer.drawImage(accent, x, y, width, height)
      tintLayer(layer, size, accentColor)
      output.drawImage(layer.canvas, 0, 0)
    }

    if (badgeColor && badgeOutline) {
      for (const [radius, color] of [[0.169, badgeOutline], [0.135, badgeColor]] as const) {
        output.beginPath()
        output.arc(size * 0.79, size * 0.21, size * radius, 0, Math.PI * 2)
        output.fillStyle = color
        output.fill()
      }
    }

    const png = output.canvas.toDataURL('image/png')
    if (png === 'data:,') throw new Error('Canvas image is empty')
    return png
  })
}

export function watchBrandImage(
  doc: Document,
  artwork: BrandArtworkOptions,
  { size, tightCrop = 0, throttleMs = 0, element, canvasGlow = true, badgeToken }: {
    size: number
    tightCrop?: number
    throttleMs?: number
    element?: HTMLElement
    canvasGlow?: boolean
    badgeToken?: string
  },
  onImage: (result: BrandRenderResult | undefined) => void,
): () => void {
  const view = doc.defaultView
  if (typeof view?.CanvasRenderingContext2D !== 'function') return () => {}
  const colorContext = canvasContext(doc, 1, true)
  if (!colorContext) return () => {}

  const root = doc.documentElement
  const pixels = Math.max(1, Math.round(size))
  const crop = clamp(tightCrop, 0, 0.15, 0)
  const interval = clamp(throttleMs, 0, 2 ** 31 - 1, 0)
  const glow = glowByTheme(artwork.glow)
  let rawColor: string | undefined
  let rgb: Uint8ClampedArray | undefined
  let appearance: BrandAppearance | undefined
  let previousKey: string | undefined
  let timer: number | undefined
  let lastRender = -Infinity
  let version = 0

  const paint = () => {
    timer = undefined
    lastRender = Date.now()
    const started = version
    const current = appearance
    const deliver = (png: string | undefined) => {
      if (started !== version) return
      lastRender = Date.now()
      if (!png || !current) {
        onImage(undefined)
        return
      }
      const glowColor = current.intensity > 0 && current.radius > 0
        ? `rgba(${current.rgb.subarray(0, 3).join(', ')}, ${current.intensity * current.rgb[3] / 255})`
        : undefined
      onImage({ png, glowColor, glowRadius: current.radius })
    }
    if (current) {
      void renderBrand(doc, artwork, current, pixels, crop, canvasGlow).then(deliver, () => deliver(undefined))
    } else {
      deliver(undefined)
    }
  }

  const update = () => {
    const rootStyles = view.getComputedStyle(root)
    const styles = element ? view.getComputedStyle(element) : rootStyles
    const token = rootStyles.getPropertyValue(artwork.accentToken ?? '--accent').trim()
    if (rawColor !== token) {
      rawColor = token
      rgb = readColor(colorContext, token)
    }
    const theme = root.dataset.theme ?? ''
    const light = theme === 'light'
    const intensity = clamp(
      styleNumber(styles, '--pui-brand-glow-opacity') ?? (light ? glow.light : glow.dark), 0, 1, light ? 0.4 : 0.65,
    )
    const radius = clamp(styleNumber(styles, '--pui-brand-glow-radius', true) ?? glow.radius, 0, Infinity, 6)
    const color = rgb?.join(',') ?? ''
    const badgeColor = badgeToken ? rootStyles.getPropertyValue(badgeToken).trim() : undefined
    const badgeOutline = badgeToken ? rootStyles.getPropertyValue('--bg').trim() : undefined
    const key = JSON.stringify([color, theme, intensity, radius, badgeColor, badgeOutline])
    if (previousKey === key) return
    previousKey = key
    appearance = rgb?.[3] ? { color, theme, rgb, intensity, radius, badgeColor, badgeOutline } : undefined
    version++

    if (timer !== undefined) return
    const delay = interval - (Date.now() - lastRender)
    if (delay > 0) timer = view.setTimeout(paint, delay)
    else paint()
  }

  const observer = new view.MutationObserver(update)
  observer.observe(root, { attributes: true, attributeFilter: themeAttributes })
  update()

  return () => {
    version++
    observer.disconnect()
    if (timer !== undefined) view.clearTimeout(timer)
  }
}
