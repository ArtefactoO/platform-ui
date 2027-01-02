import { ColorArea } from '@heroui/react/color-area'
import { ColorPicker } from '@heroui/react/color-picker'
import { ColorSlider } from '@heroui/react/color-slider'
import { useId, useRef, useState } from 'react'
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

function normalizeHex(value: string) {
  const hex = value.trim().replace(/^#/, '').toUpperCase()
  if (/^[0-9A-F]{6}$/.test(hex)) return '#' + hex
  if (/^[0-9A-F]{3}$/.test(hex)) return '#' + [...hex].map(digit => digit.repeat(2)).join('')
  return null
}

const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'
const sampleClass = 'rounded-md px-2.5 py-1 text-xs font-medium'

export function CustomThemeEditor({
  contrast, initialTheme, language, recentThemes = [], activeTheme, onApply, onReset, onSelectRecent, onRemoveRecent,
}: CustomThemeEditorProps) {
  const { t } = useUIStrings(language)
  const importId = useId()
  const tintHintId = useId()
  const colorField = useRef<HTMLButtonElement>(null)
  const [theme, setTheme] = useState(initialTheme)
  const mode = currentTheme()
  const preview = generateTheme({ ...theme, mode, contrast })
  const hexFor = (item: CustomTheme) => typeof item.accent === 'number'
    ? generateTheme({ ...item, mode, contrast }).accent.toUpperCase()
    : normalizeHex(item.accent)!
  const hex = typeof theme.accent === 'number' ? preview.accent.toUpperCase() : normalizeHex(theme.accent)!
  const [hexDraft, setHexDraft] = useState<string | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [importValue, setImportValue] = useState('')
  const [importInvalid, setImportInvalid] = useState(false)
  const [copyStatus, setCopyStatus] = useState<'copied' | 'copyFailed' | null>(null)
  const activeKey = activeTheme && serializeTheme(activeTheme)

  function setColor(accent: string) {
    setTheme(previous => ({ ...previous, accent }))
    setCopyStatus(null)
  }

  function importTheme() {
    const loaded = parseTheme(importValue)
    setImportInvalid(!loaded)
    if (!loaded) return
    setTheme(loaded)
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
        <ColorPicker value={hex} onChange={color => {
          setColor(color.toString('hex').toUpperCase())
          setHexDraft(null)
        }}>
          <ColorPicker.Trigger ref={colorField} aria-label={t('themeColorField')} className="w-full justify-start">
            <span className="size-4 rounded border border-control" style={{ backgroundColor: hex }} />
            {t('themeColorField')}
          </ColorPicker.Trigger>
          <ColorPicker.Popover className="w-[min(18rem,calc(100vw-2rem))]">
            <ColorArea aria-label={t('themeColorField')} className="max-w-full"
              colorSpace="hsb" xChannel="saturation" yChannel="brightness">
              <ColorArea.Thumb />
            </ColorArea>
            <ColorSlider aria-label={t('themeHue')} channel="hue" colorSpace="hsb">
              <ColorSlider.Track><ColorSlider.Thumb /></ColorSlider.Track>
            </ColorSlider>
          </ColorPicker.Popover>
        </ColorPicker>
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
