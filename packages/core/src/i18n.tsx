import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { UILanguageContext, UILanguageControlContext } from './language-context'
import { localeName, translateMessage, type Language, type Messages, type MessageValues } from './messages.mjs'
import { readPreferenceCookie, writePreferenceCookie } from './preference-cookie'

export * from './messages.mjs'
export { useUILanguage, useUILanguageControl, useUIStrings, type UILanguageControl } from './language-context'
export { languages, languageNames, uiMessages } from './ui-messages'

export interface I18nOptions {
  storageKey: string
  defaultLanguage?: Language
  cookieDomain?: string
}

export function createI18n<Key extends string>(
  catalog: Messages<Key>,
  { storageKey, defaultLanguage = 'ru', cookieDomain }: I18nOptions,
) {
  const tools = (language: Language) => ({
    language,
    locale: localeName(language),
    t: (key: Key, values?: MessageValues) => translateMessage(catalog, language, key, values),
  })
  const Context = createContext({ ...tools(defaultLanguage), setLanguage: (_: Language) => {} })

  function Provider({ children }: { children: ReactNode }) {
    const [language, setLanguageState] = useState(() => {
      const cookie = readPreferenceCookie(storageKey, cookieDomain)
      if (cookie === 'en' || cookie === 'ru') return cookie
      try {
        const saved = localStorage.getItem(storageKey)
        return saved === 'en' || saved === 'ru' ? saved : defaultLanguage
      } catch {
        return defaultLanguage
      }
    })
    const setLanguage = useCallback((next: Language) => {
      setLanguageState(next)
      writePreferenceCookie(storageKey, next, cookieDomain)
    }, [])
    const value = useMemo(() => ({ ...tools(language), setLanguage }), [language, setLanguage])
    const control = useMemo(() => ({ language, setLanguage }), [language, setLanguage])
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
