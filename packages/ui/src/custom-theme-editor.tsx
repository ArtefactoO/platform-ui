import { useId, useRef, useState, type PointerEvent } from 'react'
import { customThemeSwatches, generateTheme, parseTheme, serializeTheme, type CustomTheme, type LanguageCode, type ThemeContrast } from '@sintezza/platform-ui-core'
import { useUIStrings } from '@sintezza/platform-ui-core/i18n'
import { Button } from './button'
import { copyText } from './clipboard'
import { cn } from './cn'
import { ChevronRight, Copy, X } from './icons'
import { Input } from './input'
import { Switch } from './toggles'
import { currentTheme } from './theme'

interface CustomThemeEditorProps {
  contrast: ThemeContrast
  initialTheme: CustomTheme
  language?: LanguageCode
  recentThemes?: readonly CustomTheme[]
  activeTheme?: CustomTheme | null
  onApply: (theme: CustomTheme) => void
  onReset: () => void
  onSelectRecent?: (theme: CustomTheme) => void
  onRemoveRecent?: (theme: CustomTheme) => void
}

type Hsv = { h: number; s: number; v: number }

function normalizeHex(value: string) {
  const hex = value.trim().replace(/^#/, '').toUpperCase()
  if (/^[0-9A-F]{6}$/.test(hex)) return '#' + hex
  if (/^[0-9A-F]{3}$/.test(hex)) return '#' + [...hex].map(digit => digit.repeat(2)).join('')
  return null
}

function fromHex(hex: string): Hsv {
  const [r, g, b] = [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
  const v = Math.max(r, g, b)
  const delta = v - Math.min(r, g, b)
  const sector = delta === 0 ? 0 : v === r ? (g - b) / delta : v === g ? 2 + (b - r) / delta : 4 + (r - g) / delta
  return { h: (sector * 60 + 360) % 360, s: v === 0 ? 0 : delta / v, v }
}

function toHex({ h, s, v }: Hsv) {
  const channels = [5, 3, 1].map(offset => {
    const sector = (offset + h / 60) % 6
    const channel = v * (1 - s * Math.max(0, Math.min(sector, 4 - sector, 1)))
    return Math.round(channel * 255).toString(16).padStart(2, '0')
  })
  return ('#' + channels.join('')).toUpperCase()
}

function clamp(value: number, max = 1) {
  return Math.max(0, Math.min(max, value))
}

function dragColor(update: (x: number, y: number) => void) {
  function updateFromPointer(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect()
    if (bounds.width && bounds.height) {
      update(clamp((event.clientX - bounds.left) / bounds.width), clamp((event.clientY - bounds.top) / bounds.height))
    }
  }

  return {
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      if (event.button !== 0 || !event.isPrimary) return
      event.currentTarget.focus()
      event.currentTarget.setPointerCapture(event.pointerId)
      updateFromPointer(event)
    },
    onPointerMove(event: PointerEvent<HTMLDivElement>) {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) updateFromPointer(event)
    },
    onPointerUp(event: PointerEvent<HTMLDivElement>) {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
      updateFromPointer(event)
      event.currentTarget.releasePointerCapture(event.pointerId)
    },
  }
}

const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'
const sliderClass = cn('relative touch-none select-none rounded-md border border-line-strong', focusClass)
const sampleClass = 'rounded-md px-2.5 py-1 text-xs font-medium'

export function CustomThemeEditor({
  contrast, initialTheme, language, recentThemes = [], activeTheme, onApply, onReset, onSelectRecent, onRemoveRecent,
}: CustomThemeEditorProps) {
  const { t } = useUIStrings(language)
  const importId = useId()
  const tintHintId = useId()
  const colorField = useRef<HTMLDivElement>(null)
  const [theme, setTheme] = useState(initialTheme)
  const mode = currentTheme()
  const preview = generateTheme({ ...theme, mode, contrast })
  const hexFor = (item: CustomTheme) => typeof item.accent === 'number'
    ? generateTheme({ ...item, mode, contrast }).accent.toUpperCase()
    : normalizeHex(item.accent)!
  const hex = typeof theme.accent === 'number' ? preview.accent.toUpperCase() : normalizeHex(theme.accent)!
  const [hsv, setHsv] = useState(() => fromHex(hex))
  const [hexDraft, setHexDraft] = useState<string | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [importValue, setImportValue] = useState('')
  const [importInvalid, setImportInvalid] = useState(false)
  const [copyStatus, setCopyStatus] = useState<'copied' | 'copyFailed' | null>(null)
  const activeKey = activeTheme && serializeTheme(activeTheme)
  const saturation = Math.round(hsv.s * 100)
  const brightness = Math.round(hsv.v * 100)

  function setColor(accent: string) {
    setTheme(previous => ({ ...previous, accent }))
    setHsv(fromHex(accent))
    setCopyStatus(null)
  }

  function setPickerColor(next: Hsv) {
    setHsv(next)
    setTheme(previous => ({ ...previous, accent: toHex(next) }))
    setHexDraft(null)
    setCopyStatus(null)
  }

  function importTheme() {
    const loaded = parseTheme(importValue)
    setImportInvalid(!loaded)
    if (!loaded) return
    setTheme(loaded)
    setHsv(fromHex(hexFor(loaded)))
    setHexDraft(null)
    setCopyStatus(null)
  }

  return (
    <form data-slot="custom-theme-editor" className="space-y-3.5" onSubmit={event => { event.preventDefault(); onApply(theme) }}>
      {recentThemes.length > 0 && (
        <div role="group" aria-label={t('themeRecent')} className="space-y-1.5">
          <div className="text-xs font-medium text-muted">{t('themeRecent')}</div>
          <div className="flex flex-wrap gap-2">
            {recentThemes.map(item => {
              const key = serializeTheme(item)
              const color = hexFor(item)
              const label = item.tintSurfaces ? t('themeRecentTinted', { hex: color }) : color
              return (
                <div key={key} className={cn(
                  'flex items-center rounded-md border font-mono text-xs',
                  activeKey === key ? 'border-accent bg-accent-soft' : 'border-line bg-panel2 hover:border-line-strong',
                )}>
                  <button
                    type="button" aria-label={label} aria-pressed={activeKey === key}
                    className={cn('flex min-h-7 cursor-pointer items-center gap-1 rounded px-1 hover:bg-hover', focusClass)}
                    onClick={() => (onSelectRecent ?? onApply)(item)}
                  >
                    <span aria-hidden="true" className={cn('size-3 rounded-sm border border-line-strong', item.tintSurfaces && 'outline outline-offset-1')}
                      style={{ backgroundColor: color, outlineColor: color }} />
                    {color}
                  </button>
                  {onRemoveRecent && (
                    <button
                      type="button" aria-label={t('themeRemoveRecent', { theme: label })}
                      className={cn('grid h-7 w-6 cursor-pointer place-items-center rounded text-muted hover:bg-hover hover:text-text', focusClass)}
                      onClick={() => {
                        colorField.current?.focus({ preventScroll: true })
                        onRemoveRecent(item)
                      }}
                    ><X aria-hidden="true" className="size-3.5" /></button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="space-y-2.5 rounded-lg border border-line bg-panel2 p-3">
        <div
          ref={colorField} role="slider" tabIndex={0} aria-label={t('themeColorField')}
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={saturation}
          aria-valuetext={t('themeColorFieldValue', { hex, s: saturation, v: brightness })}
          className={cn('h-32 cursor-crosshair sm:h-36', sliderClass)}
          style={{ background: `linear-gradient(to top, black, transparent), linear-gradient(to right, white, transparent), hsl(${hsv.h} 100% 50%)` }}
          {...dragColor((s, y) => setPickerColor({ ...hsv, s, v: 1 - y }))}
          onKeyDown={event => {
            const step = event.shiftKey ? 0.1 : 0.01
            const { s, v } = hsv
            switch (event.key) {
              case 'ArrowLeft': setPickerColor({ ...hsv, s: clamp(s - step) }); break
              case 'ArrowRight': setPickerColor({ ...hsv, s: clamp(s + step) }); break
              case 'ArrowDown': setPickerColor({ ...hsv, v: clamp(v - step) }); break
              case 'ArrowUp': setPickerColor({ ...hsv, v: clamp(v + step) }); break
              case 'Home': setPickerColor({ ...hsv, s: 0 }); break
              case 'End': setPickerColor({ ...hsv, s: 1 }); break
              default: return
            }
            event.preventDefault()
          }}
        >
          <span aria-hidden="true" className="pointer-events-none absolute size-3.5 -translate-1/2 rounded-full border-2 border-white ring-1 ring-black"
            style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }} />
        </div>
        <div
          role="slider" tabIndex={0} aria-label={t('themeHue')}
          aria-valuemin={0} aria-valuemax={360} aria-valuenow={Math.round(hsv.h)}
          className={cn(sliderClass, 'flex h-6 cursor-ew-resize items-center rounded-full border-0')}
          {...dragColor(x => setPickerColor({ ...hsv, h: x * 360 }))}
          onKeyDown={event => {
            const step = event.shiftKey ? 10 : 1
            let h = hsv.h
            switch (event.key) {
              case 'ArrowLeft':
              case 'ArrowDown': h -= step; break
              case 'ArrowRight':
              case 'ArrowUp': h += step; break
              case 'Home': h = 0; break
              case 'End': h = 360; break
              case 'PageDown': h -= 30; break
              case 'PageUp': h += 30; break
              default: return
            }
            event.preventDefault()
            setPickerColor({ ...hsv, h: clamp(h, 360) })
          }}
        >
          <span aria-hidden="true" className="pointer-events-none h-3 w-full rounded-full border border-line-strong"
            style={{ background: 'linear-gradient(to right, red, yellow, lime, cyan, blue, magenta, red)' }} />
          <span aria-hidden="true" className="pointer-events-none absolute top-1/2 size-3.5 -translate-1/2 rounded-full border-2 border-black bg-white"
            style={{ left: `${hsv.h / 360 * 100}%` }} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative w-28">
            <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2 size-4 -translate-y-1/2 rounded-sm border border-line-strong" style={{ backgroundColor: hex }} />
            <Input aria-label={t('themeHex')} spellCheck={false} autoComplete="off" className="h-8 border-line-strong bg-panel pr-1 pl-7 font-mono uppercase"
              value={hexDraft ?? hex}
              onChange={event => {
                const draft = event.target.value
                setHexDraft(draft)
                const accent = normalizeHex(draft)
                if (accent) setColor(accent)
              }}
              onBlur={() => setHexDraft(null)} />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {customThemeSwatches.map(color => (
              <button key={color} type="button" aria-label={t('themeSwatch', { hex: color })} aria-pressed={hex === color}
                className={cn('size-6 cursor-pointer rounded-md border border-line-strong hover:ring-1 hover:ring-text aria-pressed:ring-2 aria-pressed:ring-text aria-pressed:ring-offset-1 aria-pressed:ring-offset-panel2', focusClass)}
                style={{ backgroundColor: color }}
                onClick={() => { setColor(color); setHexDraft(null) }} />
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm">{t('themeTint')}</p>
          <p id={tintHintId} className="text-xs text-muted">{t('themeTintHint')}</p>
        </div>
        <Switch aria-label={t('themeTint')} aria-describedby={tintHintId} checked={theme.tintSurfaces ?? false}
          onCheckedChange={tintSurfaces => { setTheme(previous => ({ ...previous, tintSurfaces })); setCopyStatus(null) }} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-xs"
        style={{ backgroundColor: preview.panel, borderColor: preview.line, color: preview.text }}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={sampleClass} style={{ color: preview['accent-ink'], backgroundColor: preview.accent }}>{t('themePreviewPrimary')}</span>
          <span className={cn('border', sampleClass)} style={{ borderColor: preview['line-strong'] }}>{t('cancel')}</span>
          <span className="rounded-full px-2 py-0.5"
            style={{ color: preview['accent-text'], backgroundColor: `color-mix(in srgb, ${preview.accent} 11%, ${preview.panel})` }}>{t('themePreviewActive')}</span>
        </div>
        <span>{t('themePreviewLabel')}</span>
      </div>

      <div>
        <div className="flex flex-wrap justify-between gap-x-2">
          <Button size="sm" variant="ghost" className="gap-1 px-1" aria-expanded={importOpen} aria-controls={importId}
            onClick={() => setImportOpen(open => !open)}>
            <ChevronRight className={cn('size-3.5', importOpen && 'rotate-90')} aria-hidden="true" />{t('themeImportToggle')}
          </Button>
          <Button size="sm" variant="ghost" className="gap-1 px-1" onClick={async () => {
            try {
              await copyText(serializeTheme(theme))
              setCopyStatus('copied')
            } catch {
              setCopyStatus('copyFailed')
            }
          }}>
            <Copy className="size-3.5" aria-hidden="true" />{t('themeExport')}
          </Button>
        </div>
        <div id={importId} hidden={!importOpen}>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <Input className="min-w-36 flex-1" aria-label={t('themeString')} aria-invalid={importInvalid || undefined}
              value={importValue} onChange={event => { setImportValue(event.target.value); setImportInvalid(false) }}
              onKeyDown={event => {
                if (event.key !== 'Enter') return
                event.preventDefault()
                if (importValue.trim()) importTheme()
              }} />
            <Button variant="outline" disabled={!importValue.trim()} onClick={importTheme}>{t('themeImport')}</Button>
          </div>
          {importInvalid && <p role="alert" className="mt-1 text-xs text-[var(--danger-text)]">{t('invalidTheme')}</p>}
        </div>
        {copyStatus && <p role="status" className="text-xs text-muted">{t(copyStatus)}</p>}
      </div>

      <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-3">
        <Button variant="ghost" onClick={onReset}>{t('themeReset')}</Button>
        <Button type="submit">{t('themeApply')}</Button>
      </div>
    </form>
  )
}
