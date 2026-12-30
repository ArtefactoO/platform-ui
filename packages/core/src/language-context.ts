import { createContext, useCallback, useContext } from 'react'
import { localeName, translateMessage, type Language, type LanguageCode, type MessageValues } from './messages.mjs'
import { plural } from './plural'
import { englishSingularDayMessages, uiMessages } from './ui-strings'

type UIMessageKey = keyof typeof uiMessages
export type UIMessageOverrides<Lang extends string = LanguageCode> = Partial<Record<UIMessageKey, Partial<Record<Lang, string>>>>

export interface UILanguageControl<L extends string = Language> {
  language: L
  setLanguage(language: L): void
  languages?: readonly L[]
  languageNames?: Readonly<Record<string, string>>
  locales?: Readonly<Record<string, string>>
  uiMessages?: UIMessageOverrides
  fallbackLanguage?: L
}

export const UILanguageContext = createContext<LanguageCode>('ru')
export const UILanguageControlContext = createContext<UILanguageControl<LanguageCode> | null>(null)

export function useUILanguage<L extends string = Language>(): L {
  return useContext(UILanguageContext) as L
}

export function useUILanguageControl<L extends string = Language>(): UILanguageControl<L> | null {
  return useContext(UILanguageControlContext) as UILanguageControl<L> | null
}

export function useUIStrings(requestedLanguage?: LanguageCode) {
  const currentLanguage = useUILanguage<LanguageCode>()
  const control = useUILanguageControl<LanguageCode>()
  const language = requestedLanguage ?? currentLanguage
  const t = useCallback((key: UIMessageKey, values?: MessageValues) => {
    const override = control?.uiMessages?.[key]
    const one = englishSingularDayMessages[key]
    const entry = uiMessages[key]
    const days = values?.days
    const count = typeof days === 'string' && days.trim() === '1' ? 1 : days
    const localized = one !== undefined && typeof count === 'number'
      ? { ...entry, en: plural('en', count, { one, other: entry.en }) }
      : entry
    const catalog = override || localized !== entry ? { [key]: { ...localized, ...override } } : uiMessages
    return translateMessage<string>(catalog, language, key, values, control?.fallbackLanguage)
  }, [control, language])
  return { locale: localeName(language, control?.locales), t }
}
