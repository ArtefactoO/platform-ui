import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { UILanguageContext, UILanguageControlContext, type UIMessageOverrides } from './language-context'
import { localeName, translateMessage, type Language, type Messages, type MessageValues } from './messages.mjs'
import { readPreferenceCookie, writePreferenceCookie } from './preference-cookie'
import { languages, languageNames } from './ui-strings'

export * from './messages.mjs'
export { plural, type PluralForms } from './plural'
export { useUILanguage, useUILanguageControl, useUIStrings, type UILanguageControl } from './language-context'
export { languages, languageNames, uiMessages } from './ui-strings'

export interface I18nOptions<Lang extends string = Language> {
  storageKey: string
  languages?: readonly Lang[]
  defaultLanguage?: NoInfer<Lang>
  fallbackLanguage?: NoInfer<Lang>
  locales?: Readonly<Record<string, string>>
  languageNames?: Readonly<Record<string, string>>
  uiMessages?: UIMessageOverrides<NoInfer<Lang>>
  cookieDomain?: string
}

export function createI18n<Key extends string, Lang extends string = Language>(
  catalog: Messages<Key, NoInfer<Lang>>,
  options: I18nOptions<Lang>,
) {
  const { storageKey, cookieDomain, fallbackLanguage, locales, uiMessages } = options
  const supported = options.languages ?? (languages as readonly string[] as readonly Lang[])
  const names = { ...languageNames, ...options.languageNames }
  const parseLanguage = (value: string | null | undefined) => supported.find(option => option === value)
  const defaultLanguage = parseLanguage(options.defaultLanguage) ?? supported[0] ?? (languages[0] as Lang)
  const tools = (language: Lang) => ({
    language,
    locale: localeName(language, locales),
    t: (key: Key, values?: MessageValues) => translateMessage(catalog, language, key, values, fallbackLanguage),
  })
  const Context = createContext({ ...tools(defaultLanguage), setLanguage: (_: Lang) => {} })

  function Provider({ children }: { children: ReactNode }) {
    const [language, setLanguageState] = useState(() => {
      const cookie = parseLanguage(readPreferenceCookie(storageKey, cookieDomain))
      if (cookie !== undefined) return cookie
      try {
        return parseLanguage(localStorage.getItem(storageKey)) ?? defaultLanguage
      } catch {
        return defaultLanguage
      }
    })
    const setLanguage = useCallback((next: Lang) => {
      if (parseLanguage(next) === undefined) return
      setLanguageState(next)
      writePreferenceCookie(storageKey, next, cookieDomain)
    }, [])
    const value = useMemo(() => ({ ...tools(language), setLanguage }), [language, setLanguage])
    const control = useMemo(() => ({
      language, setLanguage, languages: supported, languageNames: names, locales, uiMessages, fallbackLanguage,
    }), [language, setLanguage])
    useEffect(() => {
      document.documentElement.lang = language
      try { localStorage.setItem(storageKey, language) } catch { /* Keep the choice for this session. */ }
    }, [language])
    return (
      <Context.Provider value={value}>
        <UILanguageControlContext.Provider value={control}>
          <UILanguageContext.Provider value={language}>{children}</UILanguageContext.Provider>
        </UILanguageControlContext.Provider>
      </Context.Provider>
    )
  }

  const useI18n = () => useContext(Context)

  return { Provider, useI18n }
}
