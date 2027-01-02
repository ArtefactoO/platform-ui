import type { Meta, StoryObj } from '@storybook/react-vite'
import { Workspace } from '../showcase/workspace'

const meta = { title: 'Платформа/Рабочая область', component: Workspace } satisfies Meta<typeof Workspace>
export default meta
type Story = StoryObj<typeof meta>

export const WorkspaceWithSidebar: Story = {}
export const WorkspaceWithBottomNavigation: Story = { args: { mobileNav: true, position: 'bottom-center' } }
