import { Input } from '@heroui/react/input'
import { useLayoutEffect, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ThemedBrandMark } from '@sintezza/platform-ui-react'

function svg(layer: string) {
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">${layer}</svg>`)}`
}

const baseSrc = svg(`
  <defs>
    <linearGradient id="frame" x2="0.8" y2="1">
      <stop stop-color="#777b83"/>
      <stop offset="0.42" stop-color="#383c45"/>
      <stop offset="1" stop-color="#1b1e24"/>
    </linearGradient>
  </defs>
  <path d="M56 19a16 16 0 0 1 16 0l32 18a16 16 0 0 1 8 14v26a16 16 0 0 1-8 14l-32 18a16 16 0 0 1-16 0L24 91a16 16 0 0 1-8-14V51a16 16 0 0 1 8-14Z"
    fill="url(#frame)" stroke="#858992" stroke-width="2"/>
  <path d="M64 28 101 49v30l-37 21-37-21V49Z" fill="#21242a" stroke="#525762" stroke-width="2"/>
`)

const accentSrc = svg(`
  <path d="M64 37 88 64 64 91 40 64Z" fill="#777"/>
  <path d="m64 37 24 27H64Z" fill="#d2d2d2"/>
  <path d="M64 64h24L64 91Z" fill="#4a4a4a"/>
  <path d="m64 37-24 27 24-12 24 12Z" fill="#fff" opacity=".8"/>
`)

const meta = {
  title: 'Themed brand mark',
  component: ThemedBrandMark,
  parameters: { layout: 'centered' },
} satisfies Meta
export default meta
type Story = StoryObj

function GlowSamples({ accentToken }: { accentToken?: string }) {
  return (
    <div className="flex flex-wrap justify-center gap-4">
      {[0, 0.4, 0.75, 1].map(intensity => (
        <figure key={intensity} className="grid justify-items-center gap-2">
          <ThemedBrandMark baseSrc={baseSrc} accentSrc={accentSrc} size={80} accentToken={accentToken} glow={{ intensity }} />
          <figcaption className="text-sm text-text">Свечение {intensity.toFixed(2)}</figcaption>
        </figure>
      ))}
    </div>
  )
}

export const Orange: Story = { globals: { palette: 'orange' }, render: () => <GlowSamples /> }
export const Cobalt: Story = { globals: { palette: 'cobalt' }, render: () => <GlowSamples /> }
export const Emerald: Story = { globals: { palette: 'emerald' }, render: () => <GlowSamples /> }

function CustomSamples() {
  const [color, setColor] = useState('#b674a1')
  const token = '--pui-story-brand-accent'
  useLayoutEffect(() => {
    const { style } = document.documentElement
    style.setProperty(token, color)
    return () => { style.removeProperty(token) }
  }, [color])

  return (
    <div className="grid justify-items-center gap-4">
      <label className="flex items-center gap-2 text-sm text-text">
        <Input type="color" value={color} onChange={event => setColor(event.target.value)} />
        Цвет акцента
      </label>
      <GlowSamples accentToken={token} />
    </div>
  )
}

export const CustomAccent: Story = { render: () => <CustomSamples /> }
