import { createContext, useContext } from 'react'
import { localeName, translateMessage, type Language, type MessageValues } from './messages.mjs'
import { uiMessages } from './ui-messages'

export interface UILanguageControl {
  language: Language
  setLanguage: (language: Language) => void
}

export const UILanguageContext = createContext<Language>('ru')
export const UILanguageControlContext = createContext<UILanguageControl | null>(null)

export function useUILanguage(): Language {
  return useContext(UILanguageContext)
}

export function useUILanguageControl(): UILanguageControl | null {
  return useContext(UILanguageControlContext)
}

export function useUIStrings() {
  const language = useUILanguage()
  return {
    locale: localeName(language),
    t: (key: keyof typeof uiMessages, values?: MessageValues) => translateMessage(uiMessages, language, key, values),
  }
}
