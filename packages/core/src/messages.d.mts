export type BuiltinLanguage = 'ru' | 'en'
export type Language = BuiltinLanguage
export type LanguageCode = Language | (string & {})
export type MessageValues = Readonly<Record<string, string | number>>
export type Messages<Key extends string, Lang extends string = never> = Readonly<Record<Key,
  [Lang] extends [never] ? Readonly<Record<BuiltinLanguage, string>> : Readonly<Partial<Record<Lang, string>>>
>>
export function translateMessage<Key extends string>(catalog: Readonly<Record<Key, Readonly<Partial<Record<LanguageCode, string>>>>>, language: LanguageCode, key: Key, values?: MessageValues, fallbackLanguage?: LanguageCode): string
export function localeName(language: LanguageCode, customLocales?: Readonly<Record<string, string>>): string
export function dateFormatter(language: LanguageCode, options: Intl.DateTimeFormatOptions, customLocales?: Readonly<Record<string, string>>): Intl.DateTimeFormat
