import { plural as pluralFromCore, type PluralForms } from '@sintezza/platform-ui-core'
import { uiMessages } from '@sintezza/platform-ui-core/messages'
import {
  createI18n as createCoreI18n, plural as corePlural, useUILanguage as useCoreLanguage,
  type Language as CoreLanguage, type LanguageCode as CoreLanguageCode, type Messages as CoreMessages,
} from '@sintezza/platform-ui-core/i18n'
import {
  createI18n as createReactI18n, plural as reactPlural, useUILanguage as useReactLanguage,
  type Language as ReactLanguage, type LanguageCode as ReactLanguageCode, type Messages as ReactMessages,
} from '@sintezza/platform-ui-react/i18n'
import { AccountMenu, BulkActionBar, HotkeyRegistryProvider, RelativeTime, ShortcutHelpDialog, SplitButton, TagInput, plural as pluralFromReact, useHotkeys, useTimeFormat, type AccountMenuProps } from '@sintezza/platform-ui-react'

const pluralForms: PluralForms = { one: '{count} file', other: '{count} files' }
export const pluralStrings: string[] = [
  pluralFromCore('en', 1, pluralForms), corePlural('ru-RU', 2, { few: 'файла', other: 'файлов' }),
  reactPlural('ar-EG', 2, { two: 'pair', other: 'items' }), pluralFromReact('uz', 0, { other: 'fayl' }),
]
// @ts-expect-error The required fallback is missing.
corePlural('en', 1, { one: 'file' })
// @ts-expect-error Only Intl plural categories are accepted.
reactPlural('en', 1, { singular: 'file', other: 'files' })

const languages = ['ru', 'en', 'uz'] as const
type ExpandedLanguage = (typeof languages)[number]

const coreCatalog: CoreMessages<'title'> = { title: { ru: 'Заголовок', en: 'Title' } }
const coreApi = createCoreI18n(coreCatalog, { storageKey: 'app' })
export function useCoreTitle(language: CoreLanguage) {
  const x = coreApi.useI18n()
  x.setLanguage(language)
  return [x.t('title'), coreCatalog.title[useCoreLanguage()]]
}

const coreExpanded = createCoreI18n({ title: { ru: 'Заголовок', en: 'Title', uz: 'Sarlavha' } }, {
  storageKey: 'app', languages, defaultLanguage: 'uz', fallbackLanguage: 'en',
})
export function useCoreExpandedTitle(language: ExpandedLanguage) {
  const x = coreExpanded.useI18n()
  const providerLanguage: ExpandedLanguage = x.language
  const contextLanguage: ExpandedLanguage = useCoreLanguage<ExpandedLanguage>()
  const customLanguage: CoreLanguageCode = 'de'
  x.setLanguage(language)
  // @ts-expect-error The configured languages exclude German.
  x.setLanguage(customLanguage)
  return [x.t('title'), providerLanguage, contextLanguage]
}

const reactCatalog: ReactMessages<'title'> = { title: { ru: 'Заголовок', en: 'Title' } }
const reactApi = createReactI18n(reactCatalog, { storageKey: 'app' })
export function useReactTitle(language: ReactLanguage) {
  const x = reactApi.useI18n()
  x.setLanguage(language)
  return [x.t('title'), reactCatalog.title[useReactLanguage()]]
}

const reactExpanded = createReactI18n({ title: { ru: 'Заголовок', en: 'Title', uz: 'Sarlavha' } }, {
  storageKey: 'app', languages, defaultLanguage: 'uz', fallbackLanguage: 'en',
})
export function useReactExpandedTitle(language: ExpandedLanguage) {
  const x = reactExpanded.useI18n()
  const providerLanguage: ExpandedLanguage = x.language
  const contextLanguage: ExpandedLanguage = useReactLanguage<ExpandedLanguage>()
  const customLanguage: ReactLanguageCode = 'de'
  x.setLanguage(language)
  // @ts-expect-error The configured languages exclude German.
  x.setLanguage(customLanguage)
  return [x.t('title'), providerLanguage, contextLanguage]
}

const user = { name: 'Alex' }
export function LegacyAccountMenu({ onLanguageChange }: Pick<AccountMenuProps, 'onLanguageChange'>) {
  return <AccountMenu user={user} languages={['ru', 'en']} onLanguageChange={onLanguageChange} />
}

export function ExpandedAccountMenu({ onLanguageChange }: Pick<AccountMenuProps<ExpandedLanguage>, 'onLanguageChange'>) {
  return <AccountMenu user={user} languages={languages} onLanguageChange={onLanguageChange} />
}

export const legacyMenuWithCurrentLanguage = <AccountMenu user={{ name: 'Alex' }} language="en"
  onLanguageChange={lang => { if (lang === 'ru') console.log('ru') }} />

const shortcuts = { '$mod+k': () => {} }
export function ReleaseControls() {
  const format = useTimeFormat()
  useHotkeys(shortcuts, { description: { '$mod+k': 'Find items' }, group: 'Navigation' })
  return (
    <HotkeyRegistryProvider>
      <RelativeTime value={null} fallback={format.formatDate(undefined)} tooltip />
      <TagInput aria-label="Tags" value={[]} onChange={next => void next} suggestions={['one']} />
      <BulkActionBar selectedCount={1} onClear={() => {}} actions={
        <SplitButton label="Start" variant="secondary" items={[{ id: 'pause', label: 'Pause', onSelect() {} }]} />
      } />
      <ShortcutHelpDialog />
    </HotkeyRegistryProvider>
  )
}

export const releaseStrings = [uiMessages.relativeMinutes.en, uiMessages.shortcutHelp.ru]

export const uzLocale: string = uiMessages.save.uz
