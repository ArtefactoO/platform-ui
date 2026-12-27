import type { Preview } from '@storybook/react-vite'
import { MotionConfig } from '@artefactoo/platform-ui-react/motion'
import { useLayoutEffect } from 'react'
import { DEFAULT_CONTRAST, palettes, themeContrasts, type PaletteId, type ThemeContrast, type ThemeMode } from '@artefactoo/platform-ui-core'
import '@artefactoo/platform-ui-react/styles.css'

function Theme({
  palette,
  mode,
  contrast,
  children,
}: {
  palette: PaletteId
  mode: ThemeMode
  contrast: ThemeContrast
  children: React.ReactNode
}) {
  useLayoutEffect(() => {
    const { dataset } = document.documentElement
    dataset.palette = palette
    dataset.theme = mode
    dataset.contrast = contrast
    return () => {
      delete dataset.palette
      delete dataset.theme
      delete dataset.contrast
    }
  }, [palette, mode, contrast])

  return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}

const preview: Preview = {
  initialGlobals: { palette: 'signal', mode: 'dark', contrast: DEFAULT_CONTRAST },
  globalTypes: {
    palette: {
      description: 'Color palette',
      toolbar: {
        icon: 'paintbrush',
        items: palettes.map(({ id, label }) => ({ value: id, title: label })),
        dynamicTitle: true,
      },
    },
    contrast: {
      description: 'Theme contrast',
      toolbar: {
        icon: 'contrast',
        items: themeContrasts.map(value => ({ value, title: value[0].toUpperCase() + value.slice(1) })),
        dynamicTitle: true,
      },
    },
    mode: {
      description: 'Color scheme',
      toolbar: {
        icon: 'mirror',
        items: [{ value: 'dark', title: 'Dark' }, { value: 'light', title: 'Light' }],
        dynamicTitle: true,
      },
    },
  },
  decorators: [
    (Story, { globals }) => (
      <Theme palette={globals.palette} mode={globals.mode} contrast={globals.contrast}><Story /></Theme>
    ),
  ],
}

export default preview
