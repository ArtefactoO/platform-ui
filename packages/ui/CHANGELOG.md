# @sintezza/platform-ui-react

## 0.16.3

- Added optional `apps` prop to `SessionStatePage` to render `AppSwitcher` in the header.
- Constrained image sizing inside `AppSwitcher` `variant="header"` icon slot across narrow viewports.

## 0.16.2

### Patch Changes

- Unified `AppShell` sidebar header with `AppSwitcher` brand trigger, `sidebarHeaderAction` slot, left-aligned trigger titles, 20x20 app icon slots, and borderless idle `AccountTrigger` in topbar mode.
- Updated dependencies: `@sintezza/platform-ui-core@0.16.2`.

## 0.16.1

- Расширяет PersonalApiKeysDialog метаданными, удалением и защитой при обновлении списка.
- Добавляет ленивую загрузку истории изменений в AboutDialog.
- Исправляет выбор фокуса при быстром повторном открытии Popover.

## 0.16.0

- Добавляет AppSwitcher, SessionStatePage, ErrorBoundary, Pagination и PersonalApiKeysDialog.
- Расширяет CommandPalette и Toast, добавляет useAdaptivePoll, useOperationToast и installChunkReload.
- Исправляет возврат фокуса из AboutDialog и фильтрацию сочетаний клавиш в модальных диалогах.
- Поддерживает общую тему через cookie и отдельные точки входа для тяжелых компонентов.

## 0.15.0

- Обновляет уведомление с тем же ID на месте. Добавляет состояние выполнения, время работы, индикаторы прогресса, несколько действий и раскрываемые детали.
- Учитывает размер и прокрутку шапки через `useToastTopOffset`. Нижний правый стек поддерживает отступ `--ui-toast-bottom`.
- Экспортирует утилиту адаптивного поллинга и готовые пресеты.

## 0.14.0

- Добавляет управляемое поле причины и отдельную блокировку сохранения через `saveDisabled`. Сброс доступен независимо от заполнения причины.

## 0.13.0

- Закрепляет SaveBar по центру окна браузера поверх Dialog и Drawer. Кнопки и панель сравнения остаются в области фокуса диалога.
- Добавляет `tone="danger"` для опасных действий и отключает для него встроенное сочетание сохранения.
- Сохраняет сочетания SaveBar на странице при открытой немодальной панели.

## 0.12.1

- Возвращает десктопную ширину боковой панели AppShell `--ui-sidebar-width` к 15rem (240px).

## 0.12.0

- Расширяет SaveBar панелью сравнения, счетчиками, слотом статуса и отдельной блокировкой сброса.
- Добавляет опциональное сочетание Ctrl+S / ⌘S и SaveBarGroup для нескольких форм.
- Центрирует SaveBar по рабочей области AppShell и резервирует место для прокрутки.

## 0.11.0

- Добавляет Sparkline, StatusStrip, ProgressBar, SegmentedMeter, CodeBlock и DiffBlock для метрик, состояний и конфигурации.
- Добавляет блики поверхностей, полупрозрачные слои, подсказки прокрутки, плавное раскрытие деталей и статичные варианты при ограничении движения.
- Расширяет StatTile, StatusBadge и CommandPalette. Добавляет круговую смену темы и плавное смещение уведомлений в стеке.

## 0.10.0

### Minor Changes

- Добавляет `side?: 'left' | 'right'` для `Drawer` и вариант анимации `MOTION_VARIANTS.drawerLeft`, переводит мобильный `Drawer` в `AppShell` на левый край с автозакрытием при расширении окна до `>= 1024px`.
- Добавляет закрепленный десктопный слот `sidebarHeader` в `AppShell` и перенос заголовка в две строки `wrapTitle` в `SidebarBrand`, выравнивает активный индикатор `SidebarNav` контуром `--selection-outline`.
- Исправляет доступность `AccountMenu` и `TimezoneSelector`: сохраняет имя пользователя, роль и бейдж зоны в доступном имени `AccountTrigger`, переводит выбор часового пояса на валидный ARIA combobox/listbox с `aria-activedescendant`, видимым фокусом строки поиска и встроенной подписью зоны браузера под пунктом «Локальное время», расширяет сенсорные цели до `>= 44px` на узких и touch-экранах, переносит колбэки `actions[].onSelect` и `about()` в `onCloseAutoFocus` и переводит фокусное кольцо `IconButton` на `--focus`.
- Добавляет проп `languages` в `AccountMenu`. До трех языков включительно доступны в сегментном переключателе, от четырех — в компактном списке.

### Patch Changes

- Упрощает оформление `AccountMenu`: нейтральные сегменты, компактный ряд палитр и иконка «О системе» с подсказкой в шапке.
- Updated dependencies
  - @sintezza/platform-ui-core@0.10.0

## 0.9.0

### Minor Changes

- Добавляет единый стандарт каркаса `AppShell` (встроенный skip-link, Sidebar Shell без desktop topbar, `SidebarBrand`, render-prop `sidebar`/`sidebarFooter`, Horizontal Topbar Shell с автообновлением `--ui-toast-top`), меню профиля `AccountMenu` и `AccountTrigger` со встроенными настройками темы, языка и часового пояса, контракт часовых поясов `TimezoneProvider` / `useTimezone`, контроллер языка `useUILanguageControl` и поднимает контраст `--line-strong` до >= 3.0:1 во всех палитрах, режимах и уровнях контраста.

### Patch Changes

- Updated dependencies
  - @sintezza/platform-ui-core@0.9.0

## 0.8.1

### Patch Changes

- Исправляет обновление вкладки браузера в `syncThemedFavicon`: на время работы динамического фавикона статические `link[rel="icon"]` временно убираются из `head` и восстанавливаются при очистке, а узел динамического фавикона пересоздается с явным `sizes`.
- Переносит внешнее свечение `ThemedBrandMark` в CSS `drop-shadow`, чтобы ореол не обрезался по квадратной границе `canvas`, и ограничивает радиус ореола на `canvas` для фавикона.
- Updated dependencies
  - @sintezza/platform-ui-core@0.8.1

## 0.8.0

### Minor Changes

- Добавляет `ThemedBrandMark`, `useThemedFavicon` и `syncThemedFavicon`. Логотип и фавикон перекрашивают акцентный слой по вычисленному токену темы и поддерживают настраиваемое свечение.

### Patch Changes

- Updated dependencies
  - @sintezza/platform-ui-core@0.8.0

## 0.7.0

### Minor Changes

- Добавляет DateTimeInput, ConfirmDialog с ActionPreview и DangerConfirm, SelectionChipGroup, SecretRevealDialog, OperationProgressBanner и AboutDialog.
- Добавляет русские и английские подписи для операторских компонентов. В русских подписях используется е вместо ё.

### Patch Changes

- Updated dependencies
  - @sintezza/platform-ui-core@0.7.0

## 0.6.1

### Patch Changes

- У панели несохранённых изменений появился мягкий ореол в цвете активной палитры. В светлом режиме ореол менее интенсивен.
  - @sintezza/platform-ui-core@0.6.1

## 0.6.0

### Minor Changes

- Добавлены настройки положения и времени показа уведомлений, очередь, предупреждения и программное закрытие. Компонент SaveBar показывает несохранённые изменения и действия сохранения и сброса. Общие подписи доступны на русском и английском.

### Patch Changes

- Updated dependencies
  - @sintezza/platform-ui-core@0.6.0

## 0.5.0

### Minor Changes

- Добавляет три уровня контраста для встроенных и пользовательских тем. Контраст выбирается и сохраняется через меню режима оформления. Select, вкладки и пункты меню показывают контур фокуса при навигации с клавиатуры.

### Patch Changes

- Updated dependencies
  - @sintezza/platform-ui-core@0.5.0

## 0.4.0

### Minor Changes

- Добавляет TimeRangePicker для выбора периода. Поддерживает быстрые пресеты, ручной ввод, календарь и сохранение недавних диапазонов. Подписи доступны на русском и английском языках.

### Patch Changes

- Updated dependencies
  - @sintezza/platform-ui-core@0.4.0

## 0.3.1

### Patch Changes

- Уменьшает ступенчатый ореол вокруг всплывающих панелей в темной теме. Два слоя тени отделяют панель от фона и направляют размытие вниз. Для светлой темы задана меньшая непрозрачность.
- Updated dependencies
  - @sintezza/platform-ui-core@0.3.1

## 0.3.0

### Minor Changes

- 4ea5174: Добавляет пользовательские темы на OKLCH и общую шкалу теней. React-пакет получает редактор темы, раннюю инициализацию, новые примитивы карточек, навигации и форм, а также обновленное движение Drawer и Dialog.

### Patch Changes

- Updated dependencies [4ea5174]
  - @sintezza/platform-ui-core@0.3.0

## 0.2.0

### Minor Changes

- 41bad58: Добавляет палитру Emerald в светлом и темном режимах и настройку палитры приложения по умолчанию. DataTable поддерживает встраивание в Card, а StatTile принимает иконку и подпись под значением.

### Patch Changes

- Updated dependencies [41bad58]
  - @sintezza/platform-ui-core@0.2.0

## 0.1.0

- React-компоненты на Radix, готовый CSS и примитивы операторских интерфейсов.
- Таблица с группировкой и выбором строк, действия и анимация закрытия в Drawer, статусы Timeline и элементы управления операторскими интерфейсами.
