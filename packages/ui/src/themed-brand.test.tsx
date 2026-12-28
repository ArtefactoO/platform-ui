import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

function parsedFilter(value: string) {
  const { style } = document.createElement('span')
  style.filter = value
  return style.filter
}
import { ThemedBrandMark } from './themed-brand-mark'
import { syncThemedFavicon, useThemedFavicon } from './themed-favicon'

const root = document.documentElement
const selector = 'link[rel="icon"][data-pui-themed-favicon]'
const red = '#e04020'
const redRgb = 'rgb(224, 64, 32)'
const blue = 'rgb(36 118 230)'
const green = '#3eaa79'
const colors = new Map([
  [red, [224, 64, 32, 255]],
  [redRgb, [224, 64, 32, 255]],
  [blue, [36, 118, 230, 255]],
  [green, [62, 170, 121, 255]],
])
const finish = () => vi.advanceTimersByTimeAsync(0)

function computedArtwork() {
  const calls = {
    load: vi.fn(),
    drawImage: vi.fn(),
    toDataURL: vi.fn(),
    tint: vi.fn(),
    shadow: vi.fn(),
  }
  class ImageMock {
    naturalWidth = 128
    naturalHeight = 128
    onload?: () => void
    onerror?: () => void

    set src(value: string) {
      calls.load(value)
      queueMicrotask(() => value.endsWith('-missing') ? this.onerror?.() : this.onload?.())
    }
  }

  vi.stubGlobal('Image', ImageMock)
  vi.stubGlobal('CanvasRenderingContext2D', class {})
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    const canvas = this
    const context = {
      canvas,
      fillStyle: '',
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      getImageData: vi.fn(() => ({
        data: new Uint8ClampedArray(canvas.width === 1
          ? colors.get(context.fillStyle) ?? [0, 0, 0, 0]
          : [
              0, 0, 0, 150,
              128, 128, 128, 180,
              255, 255, 255, 210,
              27, 46, 90, 0,
            ]),
      })),
      putImageData: vi.fn(({ data }: ImageData) => calls.tint([...data])),
      drawImage: calls.drawImage,
      save: vi.fn(),
      restore: vi.fn(),
      shadowOffsetX: 0,
      shadowBlur: 0,
      set shadowColor(value: string) {
        calls.shadow(value, this.shadowBlur)
      },
    }
    return context as unknown as CanvasRenderingContext2D
  })
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(function (this: HTMLCanvasElement, type) {
    calls.toDataURL(this.width, this.height, type)
    return `data:image/png;base64,brand${calls.toDataURL.mock.calls.length}`
  })
  return calls
}

afterEach(() => {
  cleanup()
  root.removeAttribute('style')
  for (const attr of ['data-theme', 'data-palette', 'data-contrast']) root.removeAttribute(attr)
  document.head.querySelectorAll(`${selector}, [data-test-brand]`).forEach(node => node.remove())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('ThemedBrandMark', () => {
  it('uses the static image in SSR and jsdom without asking for a canvas', () => {
    const props = { baseSrc: '/base.png', fallbackSrc: '/static.png', size: 44, alt: 'Product' }
    expect(renderToString(<ThemedBrandMark {...props} />)).toContain('src="/static.png"')
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
    const error = vi.spyOn(console, 'error')
    const { rerender } = render(<ThemedBrandMark {...props} className="app-mark" />)
    const mark = screen.getByRole('img', { name: 'Product' })
    expect(mark).toHaveAttribute('src', '/static.png')
    expect(mark).toHaveAttribute('width', '44')
    expect(mark).toHaveAttribute('height', '44')
    expect(mark).toHaveClass('app-mark')

    rerender(<ThemedBrandMark baseSrc="/base.png" />)
    expect(mark).toHaveAttribute('alt', '')
    expect(mark).toHaveAttribute('src', '/base.png')
    expect(mark).toHaveAttribute('width', '32')
    expect(mark).toHaveAttribute('height', '32')
    expect(getContext).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
  })

  it('passes the chosen token and glow to the compositor and preserves shadows, highlights and alpha', async () => {
    const calls = computedArtwork()
    vi.stubGlobal('devicePixelRatio', 2)
    root.dataset.theme = 'dark'
    root.style.setProperty('--accent', blue)
    root.style.setProperty('--brand-color', red)
    const { rerender } = render(
      <ThemedBrandMark baseSrc="tint-base" accentSrc="tint-accent" accentToken="--brand-color"
        glow={{ intensity: { dark: 0.8, light: 0.3 }, radius: 5 }} desaturate={0} alt="Product" />,
    )
    await waitFor(() => expect(calls.toDataURL).toHaveBeenCalledWith(64, 64, 'image/png'))
    expect(calls.shadow).not.toHaveBeenCalled()
    expect(calls.tint).toHaveBeenLastCalledWith([
      0, 0, 0, 150, 224, 65, 33, 180, 255, 255, 255, 210, 27, 46, 90, 0,
    ])
    const mark = screen.getByRole('img')
    expect(mark).toHaveAttribute('src', 'data:image/png;base64,brand1')
    expect(mark.style.filter).toBe(parsedFilter('drop-shadow(0 0 5px rgba(224, 64, 32, 0.8))'))

    act(() => { root.dataset.theme = 'light' })
    await waitFor(() => expect(mark.style.filter).toBe(parsedFilter('drop-shadow(0 0 5px rgba(224, 64, 32, 0.3))')))
    await act(async () => { root.style.setProperty('--brand-color', redRgb) })
    expect(calls.toDataURL).toHaveBeenCalledTimes(2)

    rerender(<ThemedBrandMark baseSrc="tint-base" accentSrc="tint-accent" accentToken="--brand-color" desaturate={1} />)
    await waitFor(() => expect(calls.tint).toHaveBeenLastCalledWith([
      0, 0, 0, 150, 96, 96, 96, 180, 255, 255, 255, 210, 27, 46, 90, 0,
    ]))
    expect(calls.load.mock.calls).toEqual([['tint-base'], ['tint-accent']])
  })

  it('honors scoped CSS glow overrides, including zero, and renders single-layer art', async () => {
    const calls = computedArtwork()
    root.style.setProperty('--accent', blue)
    const style = document.createElement('style')
    style.dataset.testBrand = ''
    style.textContent = '.brand-overrides { --pui-brand-glow-opacity: 0.25; --pui-brand-glow-radius: 8px; } .brand-flat { --pui-brand-glow-opacity: 0; }'
    document.head.append(style)
    const { rerender } = render(<ThemedBrandMark baseSrc="single-base" className="brand-overrides" glow={{ intensity: 1, radius: 3 }} alt="Brand" />)
    await waitFor(() => expect(screen.getByRole('img').style.filter).toBe(parsedFilter('drop-shadow(0 0 8px rgba(36, 118, 230, 0.25))')))
    rerender(<ThemedBrandMark baseSrc="single-base" className="brand-flat" alt="Brand" />)
    await waitFor(() => expect(screen.getByRole('img').style.filter).toBe(''))
    expect(calls.shadow).not.toHaveBeenCalled()
    expect(calls.tint).not.toHaveBeenCalled()
  })

  it('keeps the fallback when an image fails to load', async () => {
    const calls = computedArtwork()
    root.style.setProperty('--accent', green)
    const error = vi.spyOn(console, 'error')
    await act(async () => {
      render(<ThemedBrandMark baseSrc="broken-base" accentSrc="accent-missing" fallbackSrc="/fallback.png" alt="Product" />)
    })
    expect(calls.load).toHaveBeenCalledWith('accent-missing')
    expect(calls.toDataURL).not.toHaveBeenCalled()
    expect(screen.getByRole('img')).toHaveAttribute('src', '/fallback.png')
    expect(error).not.toHaveBeenCalled()
  })
})

describe('themed favicon', () => {
  it('does nothing without Canvas 2D and preserves the static icon', () => {
    vi.stubGlobal('CanvasRenderingContext2D', class {})
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const staticLink = document.createElement('link')
    staticLink.rel = 'icon'
    staticLink.href = '/static.png'
    staticLink.dataset.testBrand = ''
    document.head.append(staticLink)
    const observe = vi.spyOn(MutationObserver.prototype, 'observe')
    syncThemedFavicon({ baseSrc: 'no-canvas' })()
    expect(document.head.querySelector(selector)).toBeNull()
    expect(staticLink).toHaveAttribute('href', '/static.png')
    expect(observe).not.toHaveBeenCalled()
  })

  it('reads new palette colors, throttles edits and reuses cached PNGs when switching back', async () => {
    vi.useFakeTimers()
    const calls = computedArtwork()
    const style = document.createElement('style')
    style.dataset.testBrand = ''
    style.textContent = `:root[data-palette="future"] { --badge: ${red}; } :root[data-palette="custom"] { --badge: ${blue}; }`
    document.head.append(style)
    root.dataset.palette = 'future'
    const staticIcon = document.createElement('link')
    staticIcon.rel = 'icon'
    staticIcon.setAttribute('sizes', '32x32')
    staticIcon.href = '/favicon-32x32.png'
    staticIcon.dataset.testBrand = ''
    document.head.append(staticIcon)
    const dispose = syncThemedFavicon({ baseSrc: 'favicon-cache-base', accentSrc: 'favicon-cache-accent', accentToken: '--badge' })
    try {
      await finish()
      expect(staticIcon.isConnected).toBe(false)
      const link = document.head.querySelector(selector)
      expect(link).toHaveAttribute('href', 'data:image/png;base64,brand1')
      expect(link).toHaveAttribute('sizes', '64x64')
      expect(calls.toDataURL).toHaveBeenCalledWith(64, 64, 'image/png')
      expect(calls.drawImage).toHaveBeenCalledWith(expect.anything(), expect.closeTo(-3.56), expect.closeTo(-3.56),
        expect.closeTo(71.11), expect.closeTo(71.11))

      root.dataset.palette = 'custom'
      await vi.advanceTimersByTimeAsync(40)
      root.style.setProperty('--badge', green)
      await vi.advanceTimersByTimeAsync(79)
      expect(document.head.querySelector(selector)).toHaveAttribute('href', 'data:image/png;base64,brand1')
      expect(calls.toDataURL).toHaveBeenCalledTimes(1)
      await vi.advanceTimersByTimeAsync(1)
      expect(document.head.querySelector(selector)).toHaveAttribute('href', 'data:image/png;base64,brand2')
      expect(calls.shadow).toHaveBeenLastCalledWith('rgba(62, 170, 121, 0.65)', 9)

      root.style.removeProperty('--badge')
      root.dataset.palette = 'future'
      await vi.advanceTimersByTimeAsync(120)
      expect(document.head.querySelector(selector)).toHaveAttribute('href', 'data:image/png;base64,brand1')
      expect(calls.toDataURL).toHaveBeenCalledTimes(2)
    } finally {
      dispose()
    }
    expect(document.head.querySelector(selector)).toBeNull()
    expect(staticIcon.isConnected).toBe(true)
  })

  it('watches only root theme attributes and cancels pending hook work on unmount', async () => {
    vi.useFakeTimers()
    const calls = computedArtwork()
    root.style.setProperty('--accent', red)
    const observe = vi.spyOn(MutationObserver.prototype, 'observe')
    const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect')
    const { rerender, unmount } = renderHook(() => useThemedFavicon({
      baseSrc: 'hook-base', glow: { intensity: 0.4 }, throttleMs: 180,
    }))
    await finish()
    const link = document.head.querySelector(selector)
    expect(link).toBeInTheDocument()
    expect(observe).toHaveBeenCalledExactlyOnceWith(root, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-palette', 'data-contrast', 'style'],
    })

    rerender()
    expect(observe).toHaveBeenCalledTimes(1)
    root.style.setProperty('--accent', blue)
    await finish()
    expect(vi.getTimerCount()).toBe(1)
    unmount()
    expect(disconnect).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
    await vi.advanceTimersByTimeAsync(200)
    expect(calls.toDataURL).toHaveBeenCalledTimes(1)
    expect(link).not.toBeInTheDocument()
  })
})
