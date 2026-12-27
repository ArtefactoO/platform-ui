export function translateMessage(catalog, language, key, values) {
  const template = catalog[key][language]
  return values ? template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name) => Object.hasOwn(values, name) ? String(values[name]) : match) : template
}

export const localeName = language => language === 'ru' ? 'ru-RU' : 'en-GB'

const dateFormats = new Map()
export function dateFormatter(language, options) {
  const key = language + JSON.stringify(options)
  let format = dateFormats.get(key)
  if (!format) {
    format = new Intl.DateTimeFormat(localeName(language), options)
    dateFormats.set(key, format)
  }
  return format
}
