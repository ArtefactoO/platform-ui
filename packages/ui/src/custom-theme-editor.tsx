import { useState } from 'react'
import { generateTheme, parseTheme, serializeTheme, type CustomTheme, type ThemeContrast } from '@artefactoo/platform-ui-core'
import { useUIStrings } from '@artefactoo/platform-ui-core/i18n'
import { Button } from './button'
import { copyText } from './clipboard'
import { Input, Field } from './input'
import { Switch } from './toggles'
import { currentTheme } from './theme'

interface CustomThemeEditorProps {
  contrast: ThemeContrast
  initialTheme: CustomTheme
  onApply: (theme: CustomTheme) => void
  onReset: () => void
}

export function CustomThemeEditor({ contrast, initialTheme, onApply, onReset }: CustomThemeEditorProps) {
  const { t } = useUIStrings()
  const [theme, setTheme] = useState(initialTheme)
  const [importValue, setImportValue] = useState('')
  const [feedback, setFeedback] = useState<'copied' | 'copyFailed' | 'invalidTheme' | null>(null)
  const preview = generateTheme({ ...theme, mode: currentTheme(), contrast })

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onApply(theme) }}>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
        <Field label={t('themeAccent')}>
          <input
            type="color"
            className="ui-touch-target h-9 w-14 rounded border border-line-strong bg-panel2 p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            value={typeof theme.accent === 'string' ? theme.accent : preview.accent}
            onChange={(event) => setTheme((previous) => ({ ...previous, accent: event.target.value }))}
          />
        </Field>
        <Switch label={t('themeTint')} checked={theme.tintSurfaces ?? false}
          onCheckedChange={(tintSurfaces) => setTheme((previous) => ({ ...previous, tintSurfaces }))} />
      </div>
      <div className="rounded-md border p-3" style={{ backgroundColor: preview.panel, borderColor: preview.line }}>
        <span className="inline-block rounded px-2 py-1 text-sm font-medium"
          style={{ color: preview['accent-ink'], backgroundColor: preview.accent }}>{t('themePreview')}</span>
      </div>
      <Field label={t('themeString')} error={feedback === 'invalidTheme' ? t(feedback) : undefined}>
        <Input value={importValue} onChange={(event) => { setImportValue(event.target.value); setFeedback(null) }} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={!importValue.trim()} onClick={() => {
          const loaded = parseTheme(importValue)
          if (loaded) {
            setTheme(loaded)
            setFeedback(null)
          } else setFeedback('invalidTheme')
        }}>{t('themeImport')}</Button>
        <Button variant="outline" onClick={async () => {
          try {
            await copyText(serializeTheme(theme))
            setFeedback('copied')
          } catch {
            setFeedback('copyFailed')
          }
        }}>{t('themeExport')}</Button>
      </div>
      {feedback && feedback !== 'invalidTheme' && <p role="status" className="text-sm text-muted">{t(feedback)}</p>}
      <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-3">
        <Button variant="ghost" onClick={onReset}>{t('themeReset')}</Button>
        <Button type="submit">{t('themeApply')}</Button>
      </div>
    </form>
  )
}
