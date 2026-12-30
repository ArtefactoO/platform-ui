import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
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
  const tile = screen.getByText('Requests').closest<HTMLElement>('.ui-spotlight')!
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
  const user = userEvent.setup()
  await user.tab()
  expect(strip).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(onSelect).toHaveBeenLastCalledWith('ready')
  rerender(<SegmentedMeter segments={segments} selectedId="ready" onSelect={onSelect} />)
  const legend = screen.getByRole('button', { name: 'Ready 8' })
  expect(strip).toHaveAttribute('aria-pressed', 'true')
  expect(legend).toHaveAttribute('aria-pressed', 'true')
  expect(strip.firstElementChild).toHaveClass('opacity-100')
  expect(strip.firstElementChild).not.toHaveClass('scale-y-125', 'ring-text')
  expect(screen.getByRole('button', { name: 'Paused' }).firstElementChild)
    .toHaveClass('opacity-45')
  expect(legend).toHaveClass('font-medium', 'ring-line-strong', 'focus-visible:outline-focus')
  expect(screen.getByRole('button', { name: 'Paused 4' }).firstElementChild).toHaveClass('opacity-60')
  await user.tab()
  await user.tab()
  expect(legend).toHaveFocus()
  await user.keyboard(' ')
  expect(onSelect).toHaveBeenLastCalledWith(null)
  rerender(<SegmentedMeter segments={segments} selectedId="busy" onSelect={onSelect} />)
  expect(zero).toBeEnabled()
  await userEvent.click(zero)
  expect(onSelect).toHaveBeenLastCalledWith(null)
})

it('cross-highlights the strip and legend before selection and while another segment is selected', async () => {
  const segments = [
    { id: 'ready', label: 'Ready', tone: 'success', value: 58 },
    { id: 'pending', label: 'Pending', tone: 'warning', value: 1 },
    { id: 'spare', label: 'Spare', tone: 'neutral', value: 1 },
    { id: 'empty', label: 'Empty', tone: 'info', value: 0 },
  ] as const
  const onSelect = vi.fn()
  const user = userEvent.setup()
  const { container, rerender } = render(<main><SegmentedMeter segments={segments} onSelect={onSelect} /></main>)
  const strip = screen.getByRole('button', { name: 'Pending' })
  const legend = screen.getByRole('button', { name: 'Pending 1' })
  const readyFill = screen.getByRole('button', { name: 'Ready' }).firstElementChild
  const spareFill = screen.getByRole('button', { name: 'Spare' }).firstElementChild
  for (const name of ['Ready', 'Pending', 'Spare']) {
    const button = screen.getByRole('button', { name })
    expect(button).toHaveClass('rounded-none', 'first:rounded-l-full', 'last:rounded-r-full',
      'min-h-6', 'cursor-pointer', 'focus-visible:z-10', 'focus-visible:outline-2', 'focus-visible:outline-focus')
    expect(button).not.toHaveClass('rounded-sm')
    expect(button.firstElementChild).not.toHaveClass('scale-y-125')
  }
  expect(legend).toHaveClass('cursor-pointer', 'enabled:hover:bg-panel2', 'enabled:hover:ring-1',
    'enabled:hover:ring-line', 'enabled:hover:text-text')
  const zero = screen.getByRole('button', { name: 'Empty 0' })
  expect(zero).toBeDisabled()
  expect(zero).toHaveClass('disabled:cursor-not-allowed', 'disabled:opacity-50')
  await user.hover(zero)
  expect(readyFill).not.toHaveClass('opacity-55')
  expect(zero).not.toHaveClass('ring-1')
  for (const target of [strip, legend]) {
    await user.hover(target)
    expect(strip.firstElementChild).toHaveClass('opacity-100')
    expect(readyFill).toHaveClass('opacity-55')
    expect(spareFill).toHaveClass('opacity-55')
    expect(legend).toHaveClass('bg-panel2', 'ring-1', 'ring-line', 'text-text')
    await user.unhover(target)
    expect(readyFill).not.toHaveClass('opacity-55')
    expect(legend).not.toHaveClass('ring-1')
  }

  rerender(<main><SegmentedMeter segments={segments} selectedId="ready" onSelect={onSelect} /></main>)
  await user.hover(legend)
  expect(readyFill).toHaveClass('opacity-100')
  expect(strip.firstElementChild).toHaveClass('opacity-100')
  expect(spareFill).toHaveClass('opacity-45')
  expect(legend).toHaveClass('ring-line')
  act(() => { legend.focus(); legend.blur() })
  expect(strip.firstElementChild).toHaveClass('opacity-45')
  expect(legend).not.toHaveClass('ring-1')
  expect(onSelect).not.toHaveBeenCalled()
  expect((await axe(container)).violations).toEqual([])
})

const hoverSegments = [
  { id: 'a', label: 'A', tone: 'success', value: 58 },
  { id: 'b', label: 'B', tone: 'warning', value: 1 },
  { id: 'c', label: 'C', tone: 'neutral', value: 1 },
] as const

it.each([
  { change: 'the segment is removed', props: { segments: hoverSegments.slice(0, 2) } },
  { change: 'the segment becomes zero', props: { segments: hoverSegments.map(segment =>
    segment.id === 'c' ? { ...segment, value: 0 } : segment) } },
  { change: 'the legend is hidden', props: { showLegend: false } },
  { change: 'interaction is disabled', props: { onSelect: undefined } },
])('clears hover when $change and keeps it cleared after restoration', async ({ props }) => {
  const onSelect = vi.fn()
  const user = userEvent.setup()
  const { rerender } = render(<SegmentedMeter segments={hoverSegments} onSelect={onSelect} />)
  const legend = screen.getByRole('button', { name: 'C 1' })
  await user.hover(legend)
  expect(screen.getByRole('button', { name: 'A' }).firstElementChild).toHaveClass('opacity-55')
  expect(legend).toHaveClass('ring-line')

  rerender(<SegmentedMeter segments={hoverSegments} onSelect={onSelect} {...props} />)
  const currentFill = screen.queryByRole('button', { name: 'A' })?.firstElementChild
  if (currentFill) expect(currentFill).not.toHaveClass('opacity-55')
  if (!legend.isConnected) await user.hover(document.body)
  rerender(<SegmentedMeter segments={hoverSegments} onSelect={onSelect} />)

  for (const name of ['A', 'B', 'C']) {
    const fill = screen.getByRole('button', { name }).firstElementChild
    expect(fill).not.toHaveClass('opacity-55')
    expect(fill).not.toHaveClass('opacity-100')
  }
  expect(screen.getByRole('button', { name: 'C 1' })).not.toHaveClass('ring-line')
})

it('preserves hover as the value changes and when Tab blurs a neighboring button', async () => {
  const onSelect = vi.fn()
  const user = userEvent.setup()
  const { rerender } = render(<SegmentedMeter segments={hoverSegments} onSelect={onSelect} />)
  const stripA = screen.getByRole('button', { name: 'A' })
  const stripB = screen.getByRole('button', { name: 'B' })
  await user.tab()
  expect(stripA).toHaveFocus()
  await user.hover(screen.getByRole('button', { name: 'B 1' }))

  const updated = hoverSegments.map(segment => segment.id === 'b' ? { ...segment, value: 2 } : segment)
  rerender(<SegmentedMeter segments={updated} onSelect={onSelect} />)
  const legendB = screen.getByRole('button', { name: 'B 2' })
  expect(legendB).toHaveClass('ring-line')
  expect(stripA.firstElementChild).toHaveClass('opacity-55')

  await user.tab()
  expect(stripB).toHaveFocus()
  expect(legendB).toHaveClass('ring-line')
  expect(stripA.firstElementChild).toHaveClass('opacity-55')
  expect(stripB.firstElementChild).toHaveClass('opacity-100')
})

it('keeps the hover on the second segment as two clicks select it and then clear selection', async () => {
  function ControlledMeter() {
    const [selectedId, setSelectedId] = useState<string | null>(null)
    return <SegmentedMeter segments={hoverSegments} selectedId={selectedId} onSelect={setSelectedId} />
  }

  const user = userEvent.setup()
  render(<ControlledMeter />)
  const legendA = screen.getByRole('button', { name: 'A 58' })
  const legendB = screen.getByRole('button', { name: 'B 1' })
  const stripA = screen.getByRole('button', { name: 'A' })
  const stripB = screen.getByRole('button', { name: 'B' })

  await user.click(legendA)
  expect(legendA).toHaveAttribute('aria-pressed', 'true')
  await user.hover(legendB)
  expect(stripA.firstElementChild).toHaveClass('opacity-100')
  expect(stripB.firstElementChild).toHaveClass('opacity-100')

  await user.click(legendB)
  expect(legendB).toHaveAttribute('aria-pressed', 'true')
  await user.click(legendB)
  expect(legendB).toHaveAttribute('aria-pressed', 'false')
  expect(legendB).toHaveClass('ring-line')
  expect(stripA.firstElementChild).toHaveClass('opacity-55')
  expect(stripB.firstElementChild).toHaveClass('opacity-100')
})

it('retains the active source as hover moves between the strip and legend of the same segment', async () => {
  const user = userEvent.setup()
  render(<SegmentedMeter segments={hoverSegments} onSelect={vi.fn()} />)
  const stripA = screen.getByRole('button', { name: 'A' })
  const stripB = screen.getByRole('button', { name: 'B' })
  const legendB = screen.getByRole('button', { name: 'B 1' })

  for (const [from, to] of [[stripB, legendB], [legendB, stripB]]) {
    act(() => from.focus())
    await user.hover(from)
    await user.hover(to)
    expect(legendB).toHaveClass('ring-line')

    // A late event from the previous source must preserve hover on the new source.
    fireEvent.mouseOut(from, { relatedTarget: document.body })
    act(() => from.blur())
    expect(stripA.firstElementChild).toHaveClass('opacity-55')
    expect(stripB.firstElementChild).toHaveClass('opacity-100')
    expect(legendB).toHaveClass('ring-line')

    await user.hover(document.body)
    expect(legendB).not.toHaveClass('ring-line')
    expect(stripA.firstElementChild).not.toHaveClass('opacity-55')
  }
})

it.each([false, true])('opts segments into shimmer only with a positive value (interactive: %s)', interactive => {
  const segments = [
    { id: 'active', label: 'Active', tone: 'info', value: 58, animated: true },
    { id: 'static', label: 'Static', tone: 'neutral', value: 1, animated: false },
    { id: 'unspecified', tone: 'neutral', value: 1 },
    { id: 'untyped', tone: 'neutral', value: 1, animated: 'false' as unknown as boolean },
    { id: 'empty', tone: 'neutral', value: 0, animated: true },
    { id: 'negative', tone: 'neutral', value: -1, animated: true },
  ] as const
  const { container, rerender } = render(<SegmentedMeter segments={segments} onSelect={interactive ? vi.fn() : undefined} />)
  const shimmer = container.querySelectorAll('.ui-meter-shimmer')
  expect(shimmer).toHaveLength(1)
  if (interactive) expect(screen.getByRole('button', { name: 'Active' }).firstElementChild).toBe(shimmer[0])
  rerender(<SegmentedMeter segments={segments.slice(1)} onSelect={interactive ? vi.fn() : undefined} />)
  expect(container.querySelector('.ui-meter-shimmer')).toBeNull()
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

it('shows a rounded, sized track while an interactive meter has only zero values', () => {
  render(<SegmentedMeter label="Capacity" size="sm" onSelect={vi.fn()} segments={[
    { id: 'ready', label: 'Ready', tone: 'success', value: 0 },
  ]} />)
  const strip = screen.getByRole('group', { name: 'Capacity' }).firstElementChild
  expect(strip).toHaveClass('min-h-6')
  const track = strip?.firstElementChild
  expect(track).toHaveClass('bg-panel2', 'rounded-full', 'h-1')
  expect(track).toBeEmptyDOMElement()
})

it('puts the interactive stat icon at the start and honors explicit end placement', () => {
  const props = { label: 'Jobs', value: 25, icon: <svg data-testid="metric-icon" />, interactive: true }
  const { rerender } = render(<StatTile {...props} />)
  expect(screen.getByTestId('metric-icon').parentElement).not.toHaveClass('order-1')
  rerender(<StatTile {...props} layout="inline" iconPosition="end" />)
  expect(screen.getByTestId('metric-icon').parentElement).toHaveClass('order-1')
  expect(screen.getByText('25')).toHaveClass('text-lg')
})

it.each([undefined, 'start', 'end'] as const)('constrains an inline stat label with icon position %s', iconPosition => {
  const label = 'RequestProcessingDurationForTheLastTwentyFourHours'
  render(<StatTile label={label} value={42} interactive layout="inline" iconPosition={iconPosition}
    icon={iconPosition && <svg />} />)
  const heading = screen.getByText(label)
  expect(heading).toHaveClass('min-w-0', 'flex-1', '[overflow-wrap:anywhere]')
  expect(heading.parentElement).toHaveClass('min-w-0', 'flex', 'flex-[1_1_6rem]')
})

it.each([
  ['stacked', 'badge'], ['stacked', 'plain'], ['inline', 'badge'], ['inline', 'plain'],
] as const)('contains a long metric and its label in a %s %s tile', (layout, iconVariant) => {
  const label = 'DurationOfRequestProcessing'.repeat(4)
  const { container } = render(<StatTile label={label} value="123456789012345" unit="шт."
    layout={layout} iconVariant={iconVariant} iconPosition="start" icon={<svg data-testid="metric-icon" />} interactive />)
  const content = container.firstElementChild?.firstElementChild
  const arrow = container.querySelector<SVGElement>('.lucide-arrow-right')
  expect(content).toHaveClass('pr-6')
  expect(content).toContainElement(screen.getByTestId('metric-icon'))
  expect(content).toContainElement(screen.getByText(label))
  expect(arrow).toBeInTheDocument()
  expect(content).not.toContainElement(arrow)
  expect(screen.getByText(label)).toHaveClass('[overflow-wrap:anywhere]')
  expect(screen.getByText('123456789012345')).toHaveClass('min-w-0', '[overflow-wrap:anywhere]')
})
