import { Dialog, type DialogProps } from './dialog'

type DrawerProps = Omit<DialogProps, 'size' | 'side'> & {
  size?: 'default' | 'medium' | 'wide'
  side?: 'left' | 'right'
}

const widths = { default: 'w-[480px]', medium: 'w-[600px]', wide: 'w-[720px]' } as const

export function Drawer({ side = 'right', size = 'default', ...props }: DrawerProps) {
  return <Dialog {...props} side={side} widthClassName={widths[size]} />
}
