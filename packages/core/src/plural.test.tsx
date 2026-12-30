import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createI18n, plural, useUIStrings, type PluralForms } from './i18n'

const forms = { one: 'one', few: 'few', many: 'many', other: 'other' } satisfies PluralForms

describe('plural', () => {
  it.each([
    [0, 'many'], [1, 'one'], [2, 'few'], [3, 'few'], [4, 'few'], [5, 'many'],
    [11, 'many'], [12, 'many'], [13, 'many'], [14, 'many'], [15, 'many'], [20, 'many'],
    [21, 'one'], [22, 'few'], [25, 'many'], [100, 'many'], [101, 'one'], [102, 'few'],
    [111, 'many'], [1.5, 'other'], [-1, 'one'], [-2, 'few'], [-5, 'many'],
  ])('selects the Russian form for %s', (count, expected) => {
    expect(plural('ru', count, forms)).toBe(expected)
  })

  it.each([
    ['en', 0, 'other'], ['en', 1, 'one'], ['en', 2, 'other'], ['en', 5, 'other'], ['en', 1.5, 'other'],
    ['uz', 0, 'other'], ['uz', 1, 'one'], ['uz', 2, 'other'], ['uz', 5, 'other'],
  ])('selects the %s form for %s', (locale, count, expected) => {
    expect(plural(locale, count, forms)).toBe(expected)
  })

  it.each([NaN, Infinity, -Infinity])('uses other for %s', count => {
    expect(plural('ru', count, { ...forms, other: '{count}' })).toBe(String(count))
  })

  it('lets zero override the locale rule and preserves empty forms', () => {
    expect(plural('ru', 0, { ...forms, zero: 'none' })).toBe('none')
    expect(plural('en', 0, { ...forms, zero: '' })).toBe('')
    expect(plural('ar', 2, { ...forms, zero: 'none', two: 'pair' })).toBe('pair')
    expect(plural('en', 1, { one: '', other: 'items' })).toBe('')
  })

  it('falls back through many for Slavic languages and otherwise uses other', () => {
    const partial = { many: 'many', other: 'other' }
    expect(plural('ru-RU', 22, partial)).toBe('many')
    expect(plural('pl-PL', 2, partial)).toBe('many')
    expect(plural('en-GB', 1, partial)).toBe('other')
    expect(plural('ar-EG', 2, partial)).toBe('other')
    expect(plural('uz-Latn-UZ', 1, { other: 'kitob' })).toBe('kitob')
  })

  it('interpolates every count and keeps its sign', () => {
    expect(plural('ru', -2, { few: '{count} из {count}', other: '{count}' })).toBe('-2 из -2')
  })

  it('handles invalid and unsupported locales', () => {
    expect(plural('en_US', 1, forms)).toBe('other')
    expect(plural('zz-ZZ', 1, forms)).toBe('one')
  })

  it('bounds the cache, retains a frequently used locale and skips invalid tags', () => {
    const set = Map.prototype.set
    let largestSize = 0
    const writes = vi.spyOn(Map.prototype, 'set').mockImplementation(function (
      this: Map<unknown, unknown>, key: unknown, value: unknown,
    ) {
      set.call(this, key, value)
      if (value instanceof Intl.PluralRules) largestSize = Math.max(largestSize, this.size)
      return this
    })
    try {
      const frequentLocale = 'ru-x-hot'
      plural(frequentLocale, 2, forms)
      plural('ru-x-cold', 2, forms)
      const insertion = writes.mock.calls.findIndex(([key]) => key === frequentLocale)
      const cache = writes.mock.contexts[insertion] as Map<string, Intl.PluralRules>
      const frequentRules = cache.get(frequentLocale)
      expect(frequentRules).toBeInstanceOf(Intl.PluralRules)

      for (let index = 0; index < 513; index++) {
        expect(plural(`ru-x-${index}`, 2, forms)).toBe('few')
        expect(plural(`zz-x-${index}`, 1, forms)).toBe('one')
        expect(plural(frequentLocale, 2, forms)).toBe('few')
      }

      expect(largestSize).toBe(32)
      expect(cache.get(frequentLocale)).toBe(frequentRules)
      expect(cache.has('ru-x-cold')).toBe(false)

      const beforeInvalid = [...cache]
      for (let index = 0; index < 513; index++) {
        expect(plural(`ru_${index}`, 1, forms)).toBe('other')
      }
      expect([...cache]).toEqual(beforeInvalid)
    } finally {
      writes.mockRestore()
    }
  })
})

it('passes a pluralized string to t and follows the locale from createI18n', () => {
  const { Provider, useI18n } = createI18n({ summary: {
    ru: 'Всего: {items}', en: 'Total: {items}', uz: 'Jami: {items}',
  } }, {
    storageKey: 'plural-integration', languages: ['ru', 'en', 'uz'] as const,
  })
  const { result } = renderHook(() => useI18n(), { wrapper: Provider })
  const summary = (count: number, templates: PluralForms) =>
    result.current.t('summary', { items: plural(result.current.locale, count, templates) })

  expect(summary(22, { few: '{count} файла', other: '{count} файлов' })).toBe('Всего: 22 файла')
  act(() => result.current.setLanguage('en'))
  expect(summary(1, { one: '{count} file', other: '{count} files' })).toBe('Total: 1 file')
  act(() => result.current.setLanguage('uz'))
  expect(summary(5, { other: '{count} ta fayl' })).toBe('Jami: 5 ta fayl')
})

it.each([1, '1'])('uses singular English durations for %j and preserves catalog overrides', days => {
  const { Provider } = createI18n({}, {
    storageKey: 'plural-ui-messages',
    defaultLanguage: 'en',
    uiMessages: { timeRangeRetention: { en: 'Keep for {days}d' } },
  })
  const { result } = renderHook(() => useUIStrings(), { wrapper: Provider })
  const { t } = result.current
  expect(t('apiKeyDurationDays', { days })).toBe('1 day')
  expect(t('apiKeyDurationDays', { days: 3 })).toBe('3 days')
  expect(t('apiKeyDurationDays', { days: '1.0' })).toBe('1.0 days')
  expect(t('timeRangeMaxSpan', { days })).toBe('The range cannot exceed 1 day.')
  expect(t('timeRangePastRetention', { days })).toBe('Older than retention (1 day)')
  expect(t('timeRangeRetention', { days })).toBe('Keep for 1d')
  expect(renderHook(() => useUIStrings('en')).result.current.t('timeRangeRetention', { days }))
    .toBe('Retention: 1 day')
})
