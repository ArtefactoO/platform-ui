# Правила Platform UI

Начинайте с [карты кода](docs/CODEMAP.md) и [README](README.md). Границы пакетов описаны в локальных правилах [Core](packages/core/AGENTS.md), [React UI](packages/ui/AGENTS.md) и [Storybook](stories/AGENTS.md).

- Перед добавлением хелпера, типа, UI-примитива или CSS-токена проверьте карту кода и переиспользуйте существующее.
- Сохраняйте обоснованные маркеры `// arch-ok:` и `// sec-ok:`. Новые исключения оформляйте точечно с причиной.
- `@sintezza/platform-ui-core` и `@sintezza/platform-ui-react` образуют fixed-группу. При изменении версии любого пакета в том же PR обновите общую версию и якоря changelog в корневом README вручную. Сверьте их с полем `version` и первым заголовком версии в `CHANGELOG.md` каждого пакета.
- Применяйте семантические токены темы в компонентах. Литералы HEX разрешены в источнике палитр Core и тестах контракта, которые проверяют HEX.
- Сохраняйте обратную совместимость публичного API в минорных и патч-релизах, видимый `:focus-visible` и поддержку `prefers-reduced-motion`.
- В русских строках интерфейса пишите «е» без двух точек. Используйте пунктуацию без длинного тире.
- Внутренние имена сервисов, организаций, приватные домены, реестры и секреты запрещены во всем репозитории. Проверку запускает `pnpm hygiene:check` (`scripts/check-public-hygiene.mjs`).

## Проверки

### Перед коммитом

```sh
./scripts/peek sync
./scripts/peek check
```

### Перед отправкой PR

```sh
pnpm hygiene:check
pnpm typecheck
pnpm build
pnpm check:consumer-types
pnpm test
pnpm pack:check --out-dir .artifacts/npm
pnpm build:storybook
```
