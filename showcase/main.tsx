import { createRoot } from 'react-dom/client'
import { Workspace } from './workspace'
import './styles.css'

const params = new URLSearchParams(location.search)
const mode = params.get('theme') ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
localStorage.setItem('platform-ui-theme', mode)
document.documentElement.dataset.theme = mode

const root = createRoot(document.getElementById('root')!)
if (params.has('exit-check')) {
  void import('./overlay-exit').then(({ OverlayExitFixture }) => root.render(
    <OverlayExitFixture standalone={params.get('exit-check') === 'standalone'} />,
  ))
} else if (params.has('operations-focus-check')) {
  void import('./operations-focus').then(({ OperationsFocusFixture }) => root.render(
    <OperationsFocusFixture tall={params.get('operations-focus-check') === 'tall'} />,
  ))
} else {
  root.render(<Workspace mobileNav={params.has('nav')} position={params.has('center') ? 'bottom-center' : undefined} />)
}
