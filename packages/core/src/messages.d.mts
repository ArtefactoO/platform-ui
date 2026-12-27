export type Language = 'ru' | 'en'
export type MessageValues = Readonly<Record<string, string | number>>
export type Messages<Key extends string> = Readonly<Record<Key, Readonly<Record<Language, string>>>>
export function translateMessage<Key extends string>(catalog: Messages<Key>, language: Language, key: Key, values?: MessageValues): string
export function localeName(language: Language): string
export function dateFormatter(language: Language, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat
