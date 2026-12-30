import { describe, expect, it } from 'vitest'
import { languages, languageNames, uiMessages } from './ui-strings'

describe('UI message catalog', () => {
  it.each([
    'details',
    'chartTotal',
    'dismissNotice',
    'hideToastDetails',
    'toastDetails',
    'operationElapsed',
    'operationRunning',
    'progress',
    'saveBarReason',
    'saveBarReasonPlaceholder',
    'saveBarReasonRequiredPlaceholder',
    'saveBarReasonHintLabel',
  ] as const)('defines all translations for %s', key => {
    expect(uiMessages[key]).toEqual({
      ru: expect.stringMatching(/\S/),
      en: expect.stringMatching(/\S/),
      uz: expect.stringMatching(/\S/),
    })
  })

  it('uses е and avoids em dashes and semicolons in every Russian message', () => {
    for (const [key, { ru, en }] of Object.entries(uiMessages)) {
      expect(ru, key).not.toMatch(/[ёЁ—;]/u)
      expect(ru.trim(), key).not.toBe('')
      expect(en.trim(), key).not.toBe('')
    }
  })
})

it('keeps Uzbek opt-in and preserves interpolation parameters across all translations', () => {
  const placeholders = (message: string) => message.match(/\{[a-zA-Z0-9_]+\}/g)?.sort() ?? []
  expect(languages).toEqual(['ru', 'en'])
  expect(languageNames.uz).toBe("O'zbekcha")
  for (const [key, { en, uz }] of Object.entries(uiMessages)) {
    expect(uz.trim(), key).not.toBe('')
    expect(placeholders(uz), key).toEqual(placeholders(en))
  }
})
