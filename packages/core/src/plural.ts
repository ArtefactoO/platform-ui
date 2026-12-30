export type PluralForms = Readonly<Partial<Record<Intl.LDMLPluralRule, string>> & { other: string }>

const MAX_PLURAL_RULES_CACHE = 32
const pluralRules = new Map<string, Intl.PluralRules>()
const slavicLanguages = new Set(['be', 'bg', 'bs', 'cs', 'dsb', 'hr', 'hsb', 'mk', 'pl', 'ru', 'sk', 'sl', 'sr', 'uk'])

export function plural(locale: string, count: number, forms: PluralForms): string {
  let template = forms.other
  if (count === 0 && forms.zero !== undefined) {
    template = forms.zero
  } else if (Number.isFinite(count)) {
    let rules = pluralRules.get(locale)
    if (rules) {
      pluralRules.delete(locale)
    } else {
      try {
        rules = new Intl.PluralRules([locale, 'en'])
        if (pluralRules.size === MAX_PLURAL_RULES_CACHE) {
          const oldest = pluralRules.keys().next().value
          if (oldest !== undefined) pluralRules.delete(oldest)
        }
      } catch (error) {
        if (!(error instanceof RangeError)) throw error
      }
    }
    if (rules) {
      pluralRules.set(locale, rules)
      const selected = forms[rules.select(count)]
      if (selected !== undefined) {
        template = selected
      } else if (forms.many !== undefined && slavicLanguages.has(rules.resolvedOptions().locale.split('-')[0])) {
        template = forms.many
      }
    }
  }
  return template.replaceAll('{count}', String(count))
}
