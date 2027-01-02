import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('publishes the peek 0.4 UI registry and setup guide', () => {
  const read = (file: string) => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
  const rule = JSON.parse(read('ui-policy.json'))
  const manifest = JSON.parse(read('package.json'))
  expect(rule.allowed_ui_packages).toEqual(['@heroui/react', '@sintezza/platform-ui-react', '@sintezza/platform-ui-react/motion'])
  expect(rule.forbid_packages).toEqual(['@mui/material', 'antd', '@chakra-ui/react', '@mantine/core'])
  expect(rule.forbid_raw_elements).toEqual(['button', 'input', 'select', 'textarea', 'dialog'])
  expect(manifest.files).toEqual(expect.arrayContaining(['ui-policy.json', 'UI_STACK.md']))
  expect(manifest.exports['./ui-policy.json']).toBe('./ui-policy.json')
  expect(manifest.exports['./UI_STACK.md']).toBe('./UI_STACK.md')
  expect(read('UI_STACK.md')).toContain('[ui_policy]')
})
