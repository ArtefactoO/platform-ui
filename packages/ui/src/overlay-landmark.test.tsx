import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { DropdownMenu, DropdownMenuItem } from './dropdown-menu'
import { TagInput } from './tag-input'
import { Tooltip } from './tooltip'

const region = () => screen.getByRole('region', { name: 'Всплывающие элементы' })

function Triggers({ scope }: { scope: string }) {
  return (
    <>
      <Tooltip content={`Hint ${scope}`} delay={0}>
        <button type="button">Hint trigger {scope}</button>
      </Tooltip>
      <DropdownMenu trigger={<button type="button">Menu {scope}</button>}>
        <DropdownMenuItem>Open example</DropdownMenuItem>
      </DropdownMenu>
      <TagInput aria-label={`Tags ${scope}`} suggestions={['Example']} value={[]} onChange={vi.fn()} />
    </>
  )
}

beforeEach(() => {
  document.title = 'Overlay controls'
  document.documentElement.lang = 'en'
})

afterEach(() => {
  document.title = ''
  document.documentElement.removeAttribute('lang')
})

it.each(['banner', 'main'] as const)('leaves the layout children of %s and neighboring landmarks intact', async scope => {
  const user = userEvent.setup()
  render(
    <>
      <header className="space-y-4"><Triggers scope="banner" /></header>
      <main className="flex flex-col gap-4"><Triggers scope="main" /></main>
    </>,
  )
  const landmarks = ['banner', 'main'].map(role => screen.getByRole(role))
  const initial = landmarks.map(element => Array.from(element.children))
  const parent = within(screen.getByRole(scope))
  const assertStable = () => {
    expect(landmarks.map(element => Array.from(element.children))).toEqual(initial)
    expect(region().parentElement).toBe(document.body)
  }
  const assertClosed = async () => {
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Всплывающие элементы' })).not.toBeInTheDocument())
    expect(landmarks.map(element => Array.from(element.children))).toEqual(initial)
  }

  await user.hover(parent.getByRole('button', { name: `Hint trigger ${scope}` }))
  expect(region()).toContainElement(screen.getByRole('tooltip'))
  assertStable()
  expect((await axe(document.body, { rules: { region: { enabled: true } } })).violations).toEqual([])
  await user.keyboard('{Escape}')
  await assertClosed()

  await user.click(parent.getByRole('button', { name: `Menu ${scope}` }))
  expect(region()).toContainElement(screen.getByRole('menu'))
  assertStable()
  expect((await axe(document.body, { rules: { region: { enabled: true } } })).violations).toEqual([])
  await user.keyboard('{Escape}')
  await assertClosed()

  await user.click(parent.getByRole('combobox', { name: `Tags ${scope}` }))
  expect(region()).toContainElement(screen.getByRole('listbox'))
  assertStable()
  expect((await axe(document.body, { rules: { region: { enabled: true } } })).violations).toEqual([])
  await user.keyboard('{Escape}')
  await assertClosed()
})

it('shares a single landmark until the last surface unmounts', async () => {
  const view = (open: boolean) => (
    <main>
      <DropdownMenu open={open} trigger={<button type="button">Menu</button>}>
        <DropdownMenuItem>Open example</DropdownMenuItem>
      </DropdownMenu>
      <Tooltip content="Explanation" delay={0}><button type="button">Hint</button></Tooltip>
    </main>
  )
  const { rerender } = render(view(true))
  const host = region()
  act(() => fireEvent.pointerEnter(screen.getByRole('button', { name: 'Hint' })))
  expect(host).toContainElement(screen.getByRole('menu'))
  expect(host).toContainElement(screen.getByRole('tooltip'))

  rerender(view(false))
  await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
  expect(region()).toBe(host)
  fireEvent.pointerLeave(screen.getByRole('button', { name: 'Hint' }))
  await waitFor(() => expect(host).not.toBeInTheDocument())
})
