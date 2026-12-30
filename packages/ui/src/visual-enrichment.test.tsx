import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import {
  Card, CodeBlock, CommandPalette, DiffBlock, EmptyState, OperationProgressBanner, PageSurfaceHeader, ProgressBar, RadioOptionCard,
  SegmentedMeter, Sparkline, StatTile, StatusBadge, StatusStrip,
} from './index'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('draws finite singleton and flat samples and exposes values from the keyboard', async () => {
  const formatValue = (value: number, index: number) => index + ': ' + value + ' ms'
  const { container, rerender } = render(<Sparkline data={[]} />)
  expect(container.querySelector('svg path, svg circle')).toBeNull()
  expect(container.firstChild).toHaveAttribute('aria-hidden', 'true')

  rerender(<Sparkline data={[20]} />)
  expect(container.querySelector('svg circle')).toHaveAttribute('cy', '14')
  rerender(<Sparkline data={[20, NaN, 20]} label="Latency trend" interactive formatValue={formatValue} />)
  expect(container.querySelector('path[stroke]')?.getAttribute('d')).toMatch(/^M4 14 L92 14$/)
  const user = userEvent.setup()
  await user.tab()
  expect(screen.getByRole('img', { name: 'Latency trend' })).toHaveFocus()
  expect(screen.getByText('2: 20 ms')).toBeVisible()
  await user.keyboard('{ArrowLeft}')
  expect(screen.getByText('0: 20 ms')).toBeVisible()
  await user.keyboard('{Escape}')
  expect(screen.queryByText('0: 20 ms')).toBeNull()
})

it('opens segment details on keyboard focus and hover', async () => {
  const user = userEvent.setup()
  render(<StatusStrip label="Service history" segments={[
    { id: 'plain', tone: 'neutral' },
    { id: 'review', tone: 'warning', label: '10:00', detail: 'Slow response' },
  ]} />)
  const segment = within(screen.getByRole('group', { name: 'Service history' })).getByRole('img', { name: '10:00' })
  expect(segment).toHaveClass('bg-warn')
  await user.tab()
  expect(segment).toHaveFocus()
  expect(screen.getByRole('tooltip')).toHaveTextContent('Slow response')
  expect(segment).toHaveAccessibleDescription(/Slow response/)
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('tooltip')).toBeNull()
  await user.hover(segment)
  expect(await screen.findByRole('tooltip')).toHaveTextContent('Slow response')
})

it('exposes valid progress semantics and limits the running wave to active operations', () => {
  const { rerender } = render(<ProgressBar value={123} label="Rollout" showValue />)
  const progress = screen.getByRole('progressbar', { name: 'Rollout' })
  expect(progress).toHaveAttribute('aria-valuenow', '100')
  expect(progress).toHaveAttribute('aria-valuemin', '0')
  expect(progress).toHaveAttribute('aria-valuemax', '100')
  rerender(<ProgressBar value={-8} label="Rollout" />)
  expect(progress).toHaveAttribute('aria-valuenow', '0')
  rerender(<ProgressBar indeterminate label="Rollout" showValue />)
  expect(progress).not.toHaveAttribute('aria-valuenow')
  expect(progress.firstChild).toHaveClass('ui-progress-wave')

  rerender(<OperationProgressBanner status="running" label="Rollout" />)
  const wave = screen.getByRole('progressbar', { name: 'Ход выполнения' })
  expect(wave.firstChild).toHaveClass('ui-progress-wave')
  expect(wave).not.toHaveAttribute('aria-valuenow')
  rerender(<OperationProgressBanner status="success" label="Rollout" />)
  expect(screen.queryByRole('progressbar', { hidden: true })).toBeNull()
})

it('retains a text equivalent for each meter value and excludes invalid widths', () => {
  const { container } = render(<SegmentedMeter label="Pool capacity" segments={[
    { id: 'ready', label: 'Ready', tone: 'success', value: 8 },
    { id: 'busy', label: 'Busy', tone: 'warning', value: 2 },
    { id: 'invalid', label: 'Idle', tone: 'neutral', value: -1 },
  ]} />)
  const group = screen.getByRole('group', { name: 'Pool capacity' })
  expect(group.querySelector('.bg-ok')).toHaveStyle({ flex: '1 1 0%' })
  expect(group.querySelector('.bg-warn')).toHaveStyle({ flex: '0.25 1 0%' })
  expect(group.firstElementChild?.querySelector('.bg-unmg')).toBeNull()
  expect(within(group).getByRole('list')).toHaveTextContent('Idle 0')
  expect(container.querySelector('ul')).toHaveClass('sr-only')
})

it.each(['live', 'running', 'firing'])('only pulses an active status when requested (%s)', status => {
  const { rerender } = render(<StatusBadge status={status}>Активно</StatusBadge>)
  const badge = screen.getByText('Активно')
  expect(badge.firstChild).not.toHaveClass('ui-status-pulse')
  rerender(<StatusBadge status={status} pulse>Активно</StatusBadge>)
  expect(badge.firstChild).toHaveClass('ui-status-pulse')
  rerender(<StatusBadge status="ready" pulse>Активно</StatusBadge>)
  expect(badge.firstChild).not.toHaveClass('ui-status-pulse')
})

it('highlights JSON and YAML as text and copies the original input', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue({ writeText } as unknown as Clipboard)
  const payload = '<img src=x onerror=alert(1)>'
  const json = JSON.stringify({ html: payload, replicas: 3, enabled: true }, null, 2)
  const { container, rerender } = render(<CodeBlock code={json} language="json" lineNumbers />)
  expect(screen.getByText('"html"')).toHaveClass('text-accent-text')
  expect(screen.getByText(JSON.stringify(payload))).toHaveClass('text-ok')
  expect(screen.getByText('true')).toHaveClass('text-warn')
  expect(container.querySelector('img')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Скопировать' }))
  await act(async () => Promise.resolve())
  expect(writeText).toHaveBeenCalledExactlyOnceWith(json)

  rerender(<CodeBlock code={'replicas: 3 # worker count\nmessage: "' + payload + '"'} language="yaml" copyable={false} />)
  expect(screen.getByText('replicas')).toHaveClass('text-accent-text')
  expect(screen.getByText('# worker count')).toHaveClass('text-muted')
  expect(screen.getByText('3')).toHaveClass('text-warn')
  expect(container.querySelector('img')).toBeNull()
  expect(screen.queryByRole('button')).toBeNull()
})

it('preserves long YAML values without scanning for keys inside them', () => {
  const item = '  - "display name" : 42 # test'
  const description = 'description: ' + 'word word word txt '.repeat(6_000)
  const code = item + '\n' + description
  const started = performance.now()
  const { container } = render(<CodeBlock code={code} language="yaml" copyable={false} />)
  const elapsed = performance.now() - started
  const lines = container.querySelectorAll('code > span')

  expect(lines[0].textContent).toBe(item)
  expect(lines[1].textContent).toBe(description)
  expect(screen.getByText('"display name"')).toHaveClass('text-accent-text')
  expect(screen.getByText('42')).toHaveClass('text-warn')
  expect(Array.from(lines[1].querySelectorAll('.text-accent-text'), token => token.textContent)).toEqual(['description'])
  expect(elapsed).toBeLessThan(750)
})

it('parses diff hunks and retains explicit line numbers and literal markup', () => {
  const { container, rerender } = render(<DiffBlock diff={'--- a/app.yml\n+++ b/app.yml\n@@ -5,2 +8,2 @@\n replicas:\n-  min: 1\n+  min: 2'} />)
  expect(screen.getByText('@@ -5,2 +8,2 @@').parentElement).toHaveClass('text-accent-text')
  const removed = screen.getByText('- min: 1').parentElement!
  const added = screen.getByText('+ min: 2').parentElement!
  expect(removed).toHaveClass('bg-danger-soft', 'text-danger')
  expect(removed.firstChild).toHaveTextContent('6')
  expect(added).toHaveClass('bg-ok-soft', 'text-ok')
  expect(added.children[1]).toHaveTextContent('9')
  rerender(<DiffBlock lines={[{ type: 'add', content: '<iframe>', newLine: 24 }]} />)
  expect(screen.getByText('+<iframe>').parentElement?.children[1]).toHaveTextContent('24')
  expect(container.querySelector('iframe')).toBeNull()
})

it('renders stat extensions and updates the spotlight without state', async () => {
  const { container } = render(
    <Card spotlight>
      <StatTile label="Requests" value={71} animated delta={{ value: '+2%', tone: 'ok', direction: 'up' }}
        sparkline={<Sparkline label="Trend" data={[69, 71]} />} interactive />
      <RadioOptionCard name="window" label="Last hour" hint="60 samples" checked onSelect={() => {}} spotlight={false} />
    </Card>,
  )
  const tile = screen.getByText('Requests').parentElement!
  await waitFor(() => expect(tile.querySelector('number-flow-react')).toBeInTheDocument())
  expect(screen.getByText('+2%')).toHaveClass('text-ok')
  expect(within(tile).getByRole('img', { name: 'Trend' })).toBeInTheDocument()
  expect(tile).toHaveClass('ui-spotlight')
  expect(container.firstChild).toHaveClass('ui-spotlight')
  expect(screen.getByRole('radio').closest('label')).not.toHaveClass('ui-spotlight')
  fireEvent.pointerMove(tile, { clientX: 120, clientY: 72, pointerType: 'mouse' })
  expect(tile.style.getPropertyValue('--ui-spot-x')).toBe('120px')
  expect(tile.style.getPropertyValue('--ui-spot-y')).toBe('72px')
})

it('groups commands with search descriptions, icons, shortcuts and localized key hints', async () => {
  const select = vi.fn()
  const user = userEvent.setup()
  render(<CommandPalette commands={[
    { id: 'review', group: 'Actions', label: 'Review', description: 'Inspect the rollout',
      icon: <svg data-testid="command-icon" />, shortcut: 'G R', onSelect: select },
    { id: 'other', label: 'Other', onSelect: vi.fn() },
  ]} />)
  await user.click(screen.getByRole('button', { name: 'Команды' }))
  const dialog = await screen.findByRole('dialog')
  const group = within(dialog).getByRole('group', { name: 'Actions' })
  expect(within(group).getByTestId('command-icon').parentElement).toHaveAttribute('aria-hidden', 'true')
  expect(within(group).getByText('G R').tagName).toBe('KBD')
  await waitFor(() => expect(within(dialog).getByText(/Навигация/)).toBeVisible())
  expect(within(dialog).getByText('Esc').tagName).toBe('KBD')
  await user.type(within(dialog).getByRole('combobox'), 'rollout')
  expect(within(dialog).getByRole('option')).toHaveTextContent('Inspect the rollout')
  expect((await axe(dialog, { rules: { 'color-contrast': { enabled: false } } })).violations).toEqual([])
  await user.keyboard('{Enter}')
  expect(select).toHaveBeenCalledOnce()
})

it('allows ambient treatment to be switched off on both surfaces', () => {
  const { rerender } = render(<><EmptyState title="Empty" /><PageSurfaceHeader title="Overview" icon={null} /></>)
  const empty = screen.getByText('Empty').parentElement
  const header = screen.getByRole('banner')
  expect(empty).toHaveClass('ui-empty-ambient')
  expect(header).toHaveClass('ui-header-ambient')
  rerender(<><EmptyState title="Empty" ambient={false} /><PageSurfaceHeader title="Overview" icon={null} ambient={false} /></>)
  expect(empty).not.toHaveClass('ui-empty-ambient')
  expect(header).not.toHaveClass('ui-header-ambient')
})

it('has accessible names and no axe violations across microvisualizations', async () => {
  const { container } = render(
    <main>
      <Sparkline data={[2, 1]} label="Queue trend" interactive />
      <StatusStrip label="Recent checks" segments={[{ tone: 'success', label: '10:00' }]} />
      <ProgressBar value={20} label="Copying" />
      <SegmentedMeter label="Allocations" showLegend segments={[{ id: '1', label: 'Active', tone: 'info', value: 2 }]} />
      <StatusBadge status="running" pulse>Running</StatusBadge>
      <CodeBlock code={'{"enabled":true}'} language="json" title="Configuration" />
      <DiffBlock diff="+replicas: 2" title="Changes" />
    </main>,
  )
  expect((await axe(container, { rules: { 'color-contrast': { enabled: false } } })).violations).toEqual([])
})

it('toggles meter selection through the strip and legend, including clearing a selected zero', async () => {
  const segments = [
    { id: 'ready', label: 'Ready', tone: 'success', value: 8 },
    { id: 'paused', label: 'Paused', tone: 'info', value: 4 },
    { id: 'busy', label: 'Busy', tone: 'warning', value: 0 },
  ] as const
  const onSelect = vi.fn()
  const { rerender } = render(<SegmentedMeter segments={segments} onSelect={onSelect} />)
  const strip = screen.getByRole('button', { name: /^Ready$/ })
  const zero = screen.getByRole('button', { name: 'Busy 0' })
  expect(zero).toBeDisabled()
  strip.focus()
  await userEvent.keyboard('{Enter}')
  expect(onSelect).toHaveBeenLastCalledWith('ready')
  rerender(<SegmentedMeter segments={segments} selectedId="ready" onSelect={onSelect} />)
  const legend = screen.getByRole('button', { name: 'Ready 8' })
  expect(strip).toHaveAttribute('aria-pressed', 'true')
  expect(legend).toHaveAttribute('aria-pressed', 'true')
  expect(strip.firstElementChild).toHaveClass('scale-y-125')
  expect(strip.firstElementChild).not.toHaveClass('ring-text')
  expect(screen.getByRole('button', { name: 'Paused' }).firstElementChild)
    .toHaveClass('opacity-70', 'group-hover:opacity-100')
  expect(legend).toHaveClass('font-medium', 'ring-line-strong', 'focus-visible:outline-focus')
  expect(screen.getByRole('button', { name: 'Paused 4' }).firstElementChild).toHaveClass('opacity-60')
  legend.focus()
  await userEvent.keyboard(' ')
  expect(onSelect).toHaveBeenLastCalledWith(null)
  rerender(<SegmentedMeter segments={segments} selectedId="busy" onSelect={onSelect} />)
  expect(zero).toBeEnabled()
  await userEvent.click(zero)
  expect(onSelect).toHaveBeenLastCalledWith(null)
})

it('keeps a reset available for a selected zero meter segment with the legend hidden', async () => {
  const meter = [
    { id: 'ready', label: 'Ready', tone: 'success', value: 8 },
    { id: 'paused', label: 'Paused', tone: 'warning', value: 2 },
  ] as const
  const onSelect = vi.fn()
  const user = userEvent.setup()
  const { rerender } = render(<SegmentedMeter segments={meter} selectedId="paused" showLegend={false} onSelect={onSelect} />)
  expect(screen.getByRole('button', { name: 'Paused' })).toHaveAttribute('aria-pressed', 'true')
  rerender(<SegmentedMeter segments={meter.map(segment => ({ ...segment, value: 0 }))}
    selectedId="paused" showLegend={false} onSelect={onSelect} />)
  const clear = screen.getByRole('button', { name: 'Сбросить выбор' })
  expect(clear).toHaveAttribute('aria-pressed', 'true')
  await user.tab()
  expect(clear).toHaveFocus()
  await user.keyboard(' ')
  expect(onSelect).toHaveBeenCalledExactlyOnceWith(null)
})
