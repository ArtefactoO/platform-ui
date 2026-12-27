<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="Platform UI: токены, 4 палитры и React-компоненты для операторских консолей и админок">
</p>

<p align="center">
  <a href="https://github.com/ArtefactoO/platform-ui/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/ArtefactoO/platform-ui/ci.yml?branch=main&style=flat-square&label=CI" alt="CI status"></a>
  <a href="https://www.npmjs.com/package/@artefactoo/platform-ui-react"><img src="https://img.shields.io/npm/v/@artefactoo/platform-ui-react?style=flat-square&label=npm" alt="npm version"></a>
  <a href="https://artefactoo.github.io/platform-ui/"><img src="https://img.shields.io/badge/Storybook-live-7594d0?style=flat-square" alt="Storybook"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-72e0ba?style=flat-square" alt="MIT License"></a>
</p>

Дизайн-система и набор React-компонентов для плотных операторских интерфейсов: админок, консолей доступа, дашбордов доставки и мониторинга. Четыре встроенные палитры (`signal`, `cobalt`, `orange`, `emerald`), светлый и темный режимы, три уровня контраста (`soft`, `balanced`, `high`), локализация RU/EN и встроенные гарантии доступности.

**Версия пакетов 0.16.1.** Журналы изменений [@artefactoo/platform-ui-react](packages/ui/CHANGELOG.md#0161) и [@artefactoo/platform-ui-core](packages/core/CHANGELOG.md#0161). Интерактивная витрина: [Storybook](https://artefactoo.github.io/platform-ui/).

## Что внутри

- **Операторский слой из коробки:** `AppShell`, `SidebarNav`, `AppSwitcher`, `CommandPalette`, `AccountMenu`, `SaveBar`, `DataTable`, `FilterBar`, `ConfirmDialog`, `SecretRevealDialog`, `PersonalApiKeysDialog`, `OperationToast`, `StatTile` со `Sparkline`, `TimeRangePicker`.
- **Темы без мигания:** синхронная инициализация до монтирования React, сохранение темы в `localStorage` и опционально в общей cookie (`cookieDomain`), редактор пользовательской палитры и адаптивный favicon.
- **Безопасный UX:** инертные выходные анимации модалок и `Drawer` (защита от случайного срабатывания по `Enter`/`Space` во время закрытия), видимый `:focus-visible`, `prefers-reduced-motion`, 604 unit и a11y теста (`vitest-axe`).
- **Двойная совместимость:** React и React DOM 18.3 и 19, чистый ESM + TypeScript declarations, tree-shakeable subpath-импорты и шрифты IBM Plex (WOFF2) прямо в пакете.

## Быстрый старт

Установите оба пакета из публичного реестра `npmjs.org`:

```sh
npm install @artefactoo/platform-ui-core @artefactoo/platform-ui-react
```

Подключите стили один раз в точке входа (`@artefactoo/platform-ui-react/styles.css` уже включает токены, шрифты и стили компонентов). Если приложение компилирует собственные утилиты Tailwind CSS v4 на общих токенах, добавьте `@artefactoo/platform-ui-react/tailwind-theme.css`.

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@artefactoo/platform-ui-react/styles.css'
import { TimezoneProvider, ToastProvider } from '@artefactoo/platform-ui-react'
import { MotionConfig } from '@artefactoo/platform-ui-react/motion'
import { initTheme, syncThemedFavicon } from '@artefactoo/platform-ui-react/theme'

const themeKeys = {
  paletteStorageKey: 'app-palette',
  themeStorageKey: 'app-theme',
  contrastStorageKey: 'app-contrast',
  customThemeStorageKey: 'app-custom-theme',
  defaultPalette: 'cobalt' as const,
}

initTheme(themeKeys)
syncThemedFavicon({ baseSrc: '/brand-base.png', accentSrc: '/brand-accent.png' })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <TimezoneProvider storageKey="app-timezone">
        <ToastProvider>
          <App />
        </ToastProvider>
      </TimezoneProvider>
    </MotionConfig>
  </StrictMode>,
)
```

<details>
<summary>Inline-скрипт в <code>index.html</code> для старта без мигания темы</summary>

```html
<script>
  ;(function () {
    try {
      var d = document.documentElement
      var theme = localStorage.getItem('app-theme')
      var light = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches
      d.dataset.theme = theme === 'light' || theme === 'dark' ? theme : (light ? 'light' : 'dark')
      var palette = localStorage.getItem('app-palette')
      if (palette && palette !== 'signal' && palette !== 'custom') d.dataset.palette = palette
      var contrast = localStorage.getItem('app-contrast')
      if (contrast === 'soft' || contrast === 'balanced' || contrast === 'high') d.dataset.contrast = contrast
    } catch (_) {}
  })()
</script>
```

</details>

## Архитектура и точки входа

<p align="center">
  <img src="./assets/readme/architecture.svg" width="100%" alt="Архитектура пакетов Platform UI: platform-ui-core питает platform-ui-react, который используется в React 18/19 приложениях и Storybook">
</p>

| Импорт | Содержимое |
| --- | --- |
| `@artefactoo/platform-ui-react` | Все React-компоненты, хуки и утилиты (каталог в [React UI](packages/ui/README.md)) |
| `@artefactoo/platform-ui-react/styles.css` | Готовые стили компонентов, токены и шрифты |
| `@artefactoo/platform-ui-react/tailwind-theme.css` | Маппинг общих токенов в Tailwind v4 `@theme` |
| `@artefactoo/platform-ui-react/tokens.css` | Только CSS-переменные тем и контраста |
| `@artefactoo/platform-ui-react/theme` | `initTheme`, `createThemeController`, `PALETTES`, `syncThemedFavicon` |
| `@artefactoo/platform-ui-react/motion` | `MotionConfig`, `motionTransition`, `MOTION_TRANSITION`, `MOTION_VARIANTS` |
| `@artefactoo/platform-ui-react/i18n` | `createI18n`, `useUILanguage`, `useUILanguageControl` |
| `@artefactoo/platform-ui-react/timezone` | `TimezoneProvider`, `useTimezone`, форматирование дат |
| `@artefactoo/platform-ui-react/data-table` | Изолированный subpath для `DataTable` |
| `@artefactoo/platform-ui-react/command-palette` | Изолированный subpath для `CommandPalette` |
| `@artefactoo/platform-ui-react/personal-api-keys` | Изолированный subpath для `PersonalApiKeysDialog` |
| `@artefactoo/platform-ui-react/icons` | Реэкспорт `lucide-react` |
| `@artefactoo/platform-ui-react/messages` | Встроенные русские и английские строки |
| `@artefactoo/platform-ui-core` | Палитры, `themeTokens`, генерация и сериализация тем, поллинг, типы |
| `@artefactoo/platform-ui-core/tokens.css`, `/fonts.css` | Токены и шрифты IBM Plex Sans / Mono отдельно от React |

## Разработка и релизы

Требуются Node.js 22.18+ или 24.11+ и Corepack (`pnpm` закреплен в `package.json`).

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm hygiene:check
pnpm typecheck
pnpm build
pnpm test
pnpm pack:check --out-dir .artifacts/npm
pnpm storybook
```

- **CI (`ci.yml`):** проверяет публичную гигиену, TypeScript, сборку пакетов, 604 теста на Node 22 и 24, контракт npm-архивов, сборку Storybook и `./scripts/repokit check`.
- **Storybook (`storybook-pages.yml`):** push в `main` автоматически обновляет витрину на GitHub Pages.
- **Релизы (`release.yml`):** изменения фиксируются через `pnpm changeset` и `pnpm version:packages` (fixed-версия для обоих пакетов). После слияния в `main` тег `vX.Y.Z` публикует проверенные `.tgz` на `npmjs.org` через OIDC Trusted Publishing с provenance и создает GitHub Release.
- **Карта кода:** перед коммитом выполните `./scripts/repokit sync && ./scripts/repokit check`. Для merge-драйвера карты кода после клонирования запустите:

```sh
git config merge.repokit-codemap.driver './scripts/repokit merge-codemap %O %A %B'
```

## Документация и лицензия

| Тема | Документ |
| --- | --- |
| Модули, примитивы и токены | [Карта кода](docs/CODEMAP.md) |
| Правила работы с репозиторием | [AGENTS.md](AGENTS.md) |
| Токены, иконки и локализация | [Core README](packages/core/README.md) |
| Полный каталог React-компонентов | [React UI README](packages/ui/README.md) |
| Политика безопасности | [SECURITY.md](SECURITY.md) |
| Лицензия | [MIT License](LICENSE) |
