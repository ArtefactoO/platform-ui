<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="Platform UI: токены, 5 палитр и React-компоненты для операторских консолей и админок">
</p>

<p align="center">
  <a href="https://github.com/ArtefactoO/platform-ui/actions/workflows/ci.yml"><img src="https://github.com/ArtefactoO/platform-ui/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
  <a href="https://www.npmjs.com/package/@sintezza/platform-ui-react"><img src="./assets/readme/badge-npm.svg" alt="npm version v0.21.0"></a>
  <a href="https://artefactoo.github.io/platform-ui/"><img src="./assets/readme/badge-storybook.svg" alt="Storybook live"></a>
  <a href="LICENSE"><img src="./assets/readme/badge-license.svg" alt="MIT License"></a>
</p>

Дизайн-система и набор React-компонентов для плотных операторских интерфейсов: админок, консолей доступа, дашбордов доставки и мониторинга. Пять встроенных палитр (`signal`, `cobalt`, `orange`, `emerald`, `violet`), светлый и темный режимы, три уровня контраста (`soft`, `balanced`, `high`), расширяемая локализация со встроенными переводами RU/EN/UZ и встроенные гарантии доступности.

**Версия пакетов 0.21.0.** Журналы изменений [@sintezza/platform-ui-react](packages/ui/CHANGELOG.md#0210) и [@sintezza/platform-ui-core](packages/core/CHANGELOG.md#0210). Интерактивная витрина: [Storybook](https://artefactoo.github.io/platform-ui/).

В React-пакет входят навигационная цепочка, контекстная справка, лента уведомлений и опциональная нижняя навигация и `TargetSelector` для выбора цели с поиском и фильтрами. Примеры подключения есть в [каталоге React-компонентов](packages/ui/README.md).

## Что внутри

- **Операторский слой из коробки:** `AppShell`, `SidebarNav`, `AppSwitcher`, `CommandPalette`, `AccountMenu`, `SaveBar`, `DataTable`, `FilterBar`, `ConfirmDialog`, `SecretRevealDialog`, `PersonalApiKeysDialog`, `OperationToast`, `StatTile` со `Sparkline`, `TimeRangePicker`.
- **Темы без мигания:** синхронная инициализация до монтирования React, сохранение темы в `localStorage` и опционально в общей cookie (`cookieDomain`), редактор пользовательской палитры и адаптивный favicon.
- **Безопасный UX:** инертные выходные анимации модалок и `Drawer` (защита от случайного срабатывания по `Enter`/`Space` во время закрытия), видимый `:focus-visible`, `prefers-reduced-motion`, unit- и a11y-тесты (`vitest-axe`).
- **Двойная совместимость:** React и React DOM 18.3 и 19, чистый ESM + TypeScript declarations, tree-shakeable subpath-импорты и шрифты IBM Plex (WOFF2) прямо в пакете.

## Быстрый старт

Установите оба пакета из публичного реестра `npmjs.org`:

```sh
npm install @sintezza/platform-ui-core @sintezza/platform-ui-react
```

Подключите стили один раз в точке входа (`@sintezza/platform-ui-react/styles.css` уже включает токены, шрифты и стили компонентов). Если приложение компилирует собственные утилиты Tailwind CSS v4 на общих токенах, добавьте `@sintezza/platform-ui-react/tailwind-theme.css`.

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@sintezza/platform-ui-react/styles.css'
import { TimezoneProvider, ToastProvider } from '@sintezza/platform-ui-react'
import { MotionConfig } from '@sintezza/platform-ui-react/motion'
import { initTheme, syncThemedFavicon } from '@sintezza/platform-ui-react/theme'

const themeKeys = {
  paletteStorageKey: 'app-palette',
  themeStorageKey: 'app-theme',
  contrastStorageKey: 'app-contrast',
  motionStorageKey: 'app-motion',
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
<summary>Настройка темы до первой отрисовки</summary>

Скопируйте готовый скрипт Core в каталог `public` перед запуском Vite и сборкой.

```js
// scripts/copy-theme-init.mjs
import { copyFile, mkdir } from 'node:fs/promises'

const publicDir = new URL('../public/', import.meta.url)
await mkdir(publicDir, { recursive: true })
await copyFile(
  new URL(import.meta.resolve('@sintezza/platform-ui-core/theme-init.js')),
  new URL('theme-init.js', publicDir),
)
```

Запускайте `node scripts/copy-theme-init.mjs` перед `vite` и `vite build`. Подключите скрипт в начале `<head>`, перед стилями и кодом приложения. Он читает сохраненные настройки до первой отрисовки и работает с CSP `script-src 'self'`.

```html
<script src="/theme-init.js"
  data-default-palette="cobalt"
  data-contrast-key="app-contrast"
  data-motion-key="app-motion"
  data-custom-theme-key="app-custom-theme"></script>
```

Передайте те же ключи в `initTheme`. Скрипт по умолчанию использует `app-theme`, `app-palette`, `app-theme-contrast`, `app-theme-motion` и `app-palette:custom`. Ключи можно задать через `data-theme-key`, `data-palette-key`, `data-contrast-key`, `data-motion-key` и `data-custom-theme-key`. При замене ключа темы или палитры производные ключи меняются вместе с ним. Для настроек между поддоменами задайте `data-cookie-domain` и такой же `cookieDomain` в приложении.

Чтобы добавить штатные палитры, передайте `customPalettes` и `defaultPalette` в `initTheme` и в `themeOptions` компонентов `AccountMenu` и `FirstRunSetupDialog`:

```ts
const customPalettes = [{ id: 'mist', label: 'Mist', accent: '#725591', tintSurfaces: true }]
const options = { ...themeKeys, customPalettes, defaultPalette: 'mist' }
```

Передайте те же пресеты классическому скрипту как JSON в HTML-атрибуте `data-custom-palettes`, а идентификатор по умолчанию в `data-default-palette`:

```html
<script src="/theme-init.js"
  data-default-palette="mist"
  data-custom-palettes='[{"id":"mist","label":"Mist","accent":"#725591","tintSurfaces":true}]'></script>
```

При генерации HTML экранируйте значение атрибута средствами шаблонизатора. `tokens` позволяет переопределить семантические токены по уровню контраста и режиму. Встроенные идентификаторы и `custom` зарезервированы. Для узбекских строк передайте список `languages: ['ru', 'en', 'uz']` в `createI18n`.

</details>

## Архитектура и точки входа

<p align="center">
  <img src="./assets/readme/architecture.svg" width="100%" alt="Архитектура пакетов Platform UI: platform-ui-core питает platform-ui-react, который используется в React 18/19 приложениях и Storybook">
</p>

| Импорт | Содержимое |
| --- | --- |
| `@sintezza/platform-ui-core/theme-init.js` | Классический скрипт раннего применения темы |
| `@sintezza/platform-ui-react` | Основные React-компоненты, хуки и утилиты (каталог в [React UI](packages/ui/README.md)) |
| `@sintezza/platform-ui-react/charts` | `TimeSeriesChart`, `ChartCard` и `Sparkline`. Установите `recharts` версии `>=3.0.0 <4` и `react-is` той же версии, что и `react`. |
| `@sintezza/platform-ui-react/styles.css` | Готовые стили компонентов, токены и шрифты |
| `@sintezza/platform-ui-react/tailwind-theme.css` | Маппинг общих токенов в Tailwind v4 `@theme` |
| `@sintezza/platform-ui-react/tokens.css` | Только CSS-переменные тем и контраста |
| `@sintezza/platform-ui-react/theme` | `initTheme`, `createThemeController`, `PALETTES`, `syncThemedFavicon`, `useTabBadge` |
| `@sintezza/platform-ui-react/motion` | `MotionConfig`, `motionTransition`, `MOTION_TRANSITION`, `MOTION_VARIANTS` |
| `@sintezza/platform-ui-react/i18n` | `createI18n`, `useUILanguage`, `useUILanguageControl` |
| `@sintezza/platform-ui-react/timezone` | `TimezoneProvider`, `useTimezone`, форматирование дат |
| `@sintezza/platform-ui-react/data-table` | Изолированный subpath для `DataTable` |
| `@sintezza/platform-ui-react/command-palette` | Изолированный subpath для `CommandPalette` |
| `@sintezza/platform-ui-react/personal-api-keys` | Изолированный subpath для `PersonalApiKeysDialog` |
| `@sintezza/platform-ui-react/icons` | Выбранные иконки Lucide с публичными именами пакета |
| `@sintezza/platform-ui-react/messages` | Встроенные русские и английские строки |
| `@sintezza/platform-ui-core` | Палитры, `themeTokens`, генерация и сериализация тем, поллинг, типы |
| `@sintezza/platform-ui-core/tokens.css`, `/fonts.css` | Токены и шрифты IBM Plex Sans / Mono отдельно от React |

## Разработка и релизы

Требуются Node.js 22.22.2+ из ветки 22.x или 24.15.0+ из ветки 24.x и Corepack (`pnpm` закреплен в `package.json`).

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm hygiene:check
pnpm typecheck
pnpm build
pnpm check:consumer-types
pnpm test
pnpm pack:check --out-dir .artifacts/npm
pnpm storybook
```

- **CI (`ci.yml`):** проверяет публичную гигиену, TypeScript, сборку пакетов, типы публичных импортов, тесты на Node 22 и 24, контракт npm-архивов, сборку Storybook и `./scripts/repokit check`.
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
