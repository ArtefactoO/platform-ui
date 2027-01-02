# Компоненты, тема и проверка UI

Используйте `@heroui/react` для кнопок, полей, списков, вкладок и модальных окон. Для разметки используйте HTML и семантические классы Tailwind. В HeroUI 3.2.9 `Switch.Content` и `Checkbox.Content` оборачивают и `Control`, и `Label`, чтобы клик работал по самому контролу и по подписи.

В `@sintezza/platform-ui-react` находятся платформенные сценарии. Начните с `PlatformProvider` и `AppShell`. Для редактирования подключите `SaveBar`, для уведомлений подключите `ToastProvider` и `NotificationBell`.

Для очередей используйте `ActiveOperationsPanel` и `StageProgress`. Передавайте подпись фазы и причину из локализованного каталога. Для входа нового раздела используйте `PageTransition` со стабильным ключом маршрута. Все три компонента учитывают общую настройку движения.

В CSS приложения задайте порядок слоев и подключите платформенный пакет. Его собранный CSS включает HeroUI, токены Core и IBM Plex.

```css
@layer theme, base, platform-ui, components, utilities;
@import "tailwindcss";
@import "@sintezza/platform-ui-react/styles.css" layer(platform-ui);
```

Используйте семантические токены, например `var(--text)`, `var(--panel)` и `var(--focus)`. Укажите одинаковые ключи темы для `theme-init.js` и `PlatformProvider`.

В `PlatformProvider` встроена защита закрывающихся HeroUI Modal и Drawer. CSS сохраняет слой целью указателя, а обработчик перехватывает ввод до его передачи элементам окна. После анимации React Aria возвращает фокус к инициатору. Если приложение собирает провайдеры самостоятельно, вызовите `useHeroUIExitGuard()` из `@sintezza/platform-ui-react` один раз в корневом компоненте и подключите CSS выше.

Скопируйте экспорт `@sintezza/platform-ui-core/ui-policy.json` в корень проекта и подключите его в конфигурации peek 0.4.0.

```toml
[project]
name = "Workspace"

[codemap]
include_dirs = ["src"]

[ui_policy]
enabled = true
policy_file = "ui-policy.json"
include = ["src/**/*.tsx"]

[[arch_lint.rules]]
name = "ui-semantic-colors"
from = ["src/**"]
forbid_pattern = '''#[0-9a-fA-F]{3,8}\b'''
reason = "Use semantic colors from the active theme."
```

Запустите `peek check`. Для обоснованного исключения у JSX-тега добавьте рядом `ui-ok: причина`. Проверка HEX задается отдельным правилом `arch_lint` в peek 0.4.0.
