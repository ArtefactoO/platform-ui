import { describe, expect, it } from 'vitest'
import { uiMessages } from './ui-messages'

describe('UI message catalog', () => {
  it.each([
    'details',
    'hideToastDetails',
    'toastDetails',
    'operationElapsed',
    'operationRunning',
    'progress',
    'saveBarReason',
    'saveBarReasonPlaceholder',
    'saveBarReasonRequiredPlaceholder',
    'saveBarReasonHintLabel',
  ] as const)('defines both translations for %s', key => {
    expect(uiMessages[key]).toEqual({
      ru: expect.stringMatching(/\S/),
      en: expect.stringMatching(/\S/),
    })
  })

  it('uses е and avoids em dashes in every Russian message', () => {
    for (const [key, { ru, en }] of Object.entries(uiMessages)) {
      expect(ru, key).not.toMatch(/[ёЁ—]/u)
      expect(ru.trim(), key).not.toBe('')
      expect(en.trim(), key).not.toBe('')
    }
  })
})
