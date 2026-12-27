import { Component, type ErrorInfo, type ReactNode } from 'react'
import { useUIStrings } from '@artefactoo/platform-ui-core/i18n'
import { Button } from './button'
import { CopyButton } from './copy-button'
import { CircleAlert } from './icons'

export interface ErrorBoundaryProps {
  children: ReactNode
  fallback?: (error: unknown, reset: () => void) => ReactNode
  onError?: (error: Error, info: ErrorInfo) => void
  onReset?: () => void
  resetKeys?: readonly unknown[]
}

type BoundaryState = { failed: false } | { failed: true; error: unknown }

export class ErrorBoundary extends Component<ErrorBoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false }

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { failed: true, error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.props.onError?.(error, info)
  }

  componentDidUpdate(previousProps: ErrorBoundaryProps, previousState: BoundaryState) {
    const before = previousProps.resetKeys ?? []
    const after = this.props.resetKeys ?? []
    if (previousState.failed && this.state.failed && (before.length !== after.length || before.some((key, index) => !Object.is(key, after[index])))) {
      this.reset()
    }
  }

  private reset = () => {
    this.props.onReset?.()
    this.setState({ failed: false })
  }

  render(): ReactNode {
    if (!this.state.failed) return this.props.children
    return this.props.fallback ? this.props.fallback(this.state.error, this.reset)
      : <BoundaryFallback error={this.state.error} reset={this.reset} />
  }
}

function BoundaryFallback({ error, reset }: { error: unknown; reset: () => void }) {
  const { t } = useUIStrings()
  const errorType = error instanceof TypeError ? 'TypeError'
    : error instanceof RangeError ? 'RangeError'
    : error instanceof ReferenceError ? 'ReferenceError'
    : error instanceof SyntaxError ? 'SyntaxError'
    : error instanceof Error ? 'Error' : 'NonErrorThrown'
  const diagnostics = `Error type: ${errorType}`
  return (
    <div className="rounded-lg border border-line bg-panel p-4 text-text sm:p-5">
      <div role="alert" className="flex items-start gap-3">
        <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-[var(--danger-text)]" />
        <div>
          <p className="font-semibold">{t('sectionFailed')}</p>
          <p className="mt-1 text-sm text-muted">{t('sectionFailedDescription')}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={reset}>{t('reloadSection')}</Button>
        <CopyButton label={t('copyDiagnostics')} value={diagnostics} />
      </div>
    </div>
  )
}
