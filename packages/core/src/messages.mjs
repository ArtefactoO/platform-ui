function ownEntry(record, key) {
  return record && Object.hasOwn(record, key) ? record[key] : undefined
}

export function translateMessage(catalog, language, key, values, fallbackLanguage) {
  const entry = ownEntry(catalog, key)
  const template = ownEntry(entry, language) ?? (fallbackLanguage ? ownEntry(entry, fallbackLanguage) : undefined)
    ?? entry?.en ?? entry?.ru ?? (entry && Object.values(entry).find(value => typeof value === 'string'))
  if (template === undefined) return key
  return values ? template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name) => Object.hasOwn(values, name) ? String(values[name]) : match) : template
}

const builtinLocales = { ru: 'ru-RU', en: 'en-GB', uz: 'uz-Latn-UZ' }

export function localeName(language, customLocales) {
  const locale = ownEntry(customLocales, language) ?? ownEntry(builtinLocales, language) ?? language
  try {
    return Intl.DateTimeFormat.supportedLocalesOf([locale]).length ? locale : 'en-GB'
  } catch {
    return 'en-GB'
  }
}

const dateFormats = new Map()
export function dateFormatter(language, options, customLocales) {
  const locale = localeName(language, customLocales)
  const key = locale + JSON.stringify(options)
  let format = dateFormats.get(key)
  if (!format) {
    format = new Intl.DateTimeFormat(locale, options)
    dateFormats.set(key, format)
  }
  return format
}
