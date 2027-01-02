// Кнопка в стиле принятой концепции: медь — только действия.
// Стилизация исключительно токенами (см. src/styles/tokens.css).
import { Button as HeroButton, type ButtonRootProps } from '@heroui/react/button'
import { forwardRef } from 'react'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from './cn'
import { Spinner } from './spinner'

export type ButtonVariant = 'primary' | 'outline' | 'ghost' | 'warning' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onBlur' | 'onFocus' | 'value'> {
  onBlur?: ButtonRootProps['onBlur']
  onFocus?: ButtonRootProps['onFocus']
  value?: string
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', className, type, loading = false, disabled, children, 'aria-busy': busy, 'aria-keyshortcuts': shortcuts, onClick, ...rest },
  ref,
) {
  return (
    <HeroButton
      ref={ref}
      type={type ?? 'button'}
      variant={variant === 'outline' ? 'outline' : variant === 'ghost' ? 'ghost' : variant === 'danger' ? 'danger-soft' : 'primary'}
      size={size}
      className={cn('ui-touch-target ui-control-feedback', variant === 'warning' && 'border border-warn/40 bg-warn-soft text-warn hover:border-warn/70', className)}
      {...rest}
      onClick={onClick as ButtonRootProps['onClick']}
      isDisabled={disabled || loading}
      render={props => <button {...props} aria-busy={loading || busy} aria-keyshortcuts={shortcuts} />}
    >
      {loading && <Spinner className="shrink-0 text-current" />}
      {children}
    </HeroButton>
  )
})
