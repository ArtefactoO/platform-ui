<p align="center">
  <img src="./assets/readme/banner.svg" width="100%" alt="Platform UI, a design system for React with Mono, Cobalt, Orange, Emerald, and Violet palettes">
</p>

<p align="center">
  <a href="https://github.com/ArtefactoO/platform-ui/actions/workflows/ci.yml"><img src="https://github.com/ArtefactoO/platform-ui/actions/workflows/ci.yml/badge.svg?branch=main" alt="GitHub Actions CI status"></a>
  <a href="https://www.npmjs.com/package/@sintezza/platform-ui-react"><img src="./assets/readme/badge-npm.svg" alt="npm v1.0.1"></a>
  <a href="https://artefactoo.github.io/platform-ui/"><img src="./assets/readme/badge-storybook.svg" alt="Storybook"></a>
  <a href="LICENSE"><img src="./assets/readme/badge-license.svg" alt="MIT License"></a>
</p>

Platform UI is a React 19 design system and thin platform layer built on top of `@heroui/react` 3.2.9 and Tailwind CSS 4. It pairs an app shell, data tables, charts, active operation queues, save bars, notifications, and onboarding tours with shared semantic theme tokens.

Choose from five built-in palettes in light and dark mode, with soft, balanced, or high contrast. Extensible i18n supports any BCP-47 locale through `createI18n` and `plural`.

<img src="./assets/readme/specimen.svg" width="100%" alt="Illustration of the Cobalt theme on an app shell, data table, save bar, onboarding tour, and secret reveal dialog">

## Quick start

```sh
npm install @sintezza/platform-ui-core@1.0.1 @sintezza/platform-ui-react@1.0.1 @heroui/react@^3.2.9 react-aria@^3.54.0 react-aria-components@^1.23.0 @internationalized/date@^3.12.4
```

For a Vite app, copy the packaged theme script into `public` before starting the dev server or building the app. Save the script below in your app and run it with Node.js.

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

Load the script early in `<head>`, before styles and the app entry point, so it can apply the saved theme before the first paint.

```html
<script src="/theme-init.js" data-default-palette="cobalt"></script>
```

Declare CSS cascade layers and import `@sintezza/platform-ui-react/styles.css` in your stylesheet (it bundles HeroUI styles, Core tokens, and IBM Plex fonts):

```css
@layer theme, base, platform-ui, components, utilities;
@import "tailwindcss";
@import "@sintezza/platform-ui-react/styles.css" layer(platform-ui);
@import "@sintezza/platform-ui-react/tailwind-theme.css";
@source "../node_modules/@sintezza/platform-ui-react/dist";
```

Initialize the theme before mounting React and wrap your app in `PlatformProvider` using the same defaults and storage keys:

```tsx
import { initTheme } from '@sintezza/platform-ui-react/theme'

initTheme({
  themeStorageKey: 'app-theme',
  paletteStorageKey: 'app-palette',
  defaultPalette: 'cobalt',
})
```

### Plural forms

`plural` selects a form with `Intl.PluralRules` and replaces each `{count}` with the supplied number. Provide an `other` fallback alongside the forms your locale needs.

```ts
import { plural } from '@sintezza/platform-ui-core/i18n'

plural('en', 1, { one: '{count} file', other: '{count} files' }) // 1 file
plural('ru', 22, { one: 'файл', few: 'файла', many: 'файлов', other: 'файла' }) // файла
plural('uz', 5, { other: '{count} ta fayl' }) // 5 ta fayl
```

The same helper and its `PluralForms` type are also available from the React package and its `/i18n` entry point.

## Architecture and packages

<img src="./assets/readme/architecture.svg" width="100%" alt="Core provides tokens, themes, and localization to the React component package">

| Package | What it provides | Documentation |
| --- | --- | --- |
| `@sintezza/platform-ui-core` | Theme tokens, fonts, early theme bootstrap, localization, `ui-policy.json`, and `UI_STACK.md` | [Core guide](packages/core/README.md) · [1.0.1 changelog](packages/core/CHANGELOG.md#101) |
| `@sintezza/platform-ui-react` | React 19 platform components, hooks, charts, and HeroUI theme integration | [React component guide](packages/ui/README.md) · [1.0.1 changelog](packages/ui/CHANGELOG.md#101) |

Browse the [code map](docs/CODEMAP.md) for source entry points, [UI stack guide](packages/core/UI_STACK.md) for consumer setup with `peek`, and [Storybook](https://artefactoo.github.io/platform-ui/) for interactive component examples.

## Development

Use Node.js 22.22.2+, 24.15.0+, or 26.0.0+. The workspace pins its pnpm version in `package.json`.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm hygiene:check
pnpm typecheck
pnpm build
pnpm check:consumer-types
pnpm test
pnpm pack:check --out-dir .artifacts/npm
pnpm build:storybook
./scripts/peek sync && ./scripts/peek check
```

Run `pnpm storybook` to open the component catalog locally or `pnpm preview:showcase` for the live showcase. The packages share a version through Changesets. For contribution rules and vulnerability reporting, see [AGENTS.md](AGENTS.md) and [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
