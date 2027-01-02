import type { Meta, StoryObj } from '@storybook/react-vite'
import { NativeControls } from '../showcase/controls'

const meta = { title: 'HeroUI/Контролы', component: NativeControls } satisfies Meta<typeof NativeControls>
export default meta
export const Fields: StoryObj<typeof meta> = {}
