import { DataTable } from '@sintezza/platform-ui-react'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { a, b, c, type R } from './check-data-table-types'

it.each([
  { method: 'getCanFilter', column: a, text: 'true' },
  { method: 'getSize', column: b, text: '150' },
  { method: 'getIsSelected', column: c, text: 'false' },
])('renders a consumer column that calls $method', ({ column, text }) => {
  const html = renderToStaticMarkup(createElement(DataTable<R>, {
    label: 'Records',
    rows: [{ id: 'one' }],
    columns: [column],
    getRowId: row => row.id,
  }))

  expect(html).toContain('>' + text + '<')
})
