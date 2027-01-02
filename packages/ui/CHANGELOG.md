# @sintezza/platform-ui-react

## 1.0.1

- Keep IBM Plex Sans and IBM Plex Mono as the default fonts when HeroUI styles are loaded.
- Keep small HeroUI buttons and toggle buttons, inputs, and select triggers at 32 px across viewport sizes and pointer types.
- Skip page entrance motion during an active onboarding tour so its targets are in their final position before measurement.

## 1.0.0

- Rebase on `@heroui/react` 3.2.9 and Tailwind CSS 4 while requiring React 19 (`>=19.0.0 <20`).
- Trim the package to the thin platform layer (`PlatformProvider`, `AppShell`, `SaveBar`, `ToastProvider`, `NotificationBell`, `OnboardingProvider`, `DataTable`, `FilterBar`, `CommandPalette`, `ApiReference`, `SecretRevealDialog`, `SessionStatePage`, `PersonalApiKeysDialog`, `Charts`, and HeroUI theme integration).
- Add `StageProgress`, `ActiveOperationsPanel`, and `PageTransition` with reduced-motion and keyboard focus visibility support.
- Add `useHeroUIExitGuard` (enabled in `PlatformProvider`) to prevent interaction or click-through while HeroUI `Modal` and `Drawer` surfaces animate out.
- Fix theme View Transitions (`:root[data-ui-theme-transition]`) and smooth `AccountMotionSwitch` transitions alongside HeroUI styles.

## 0.24.1

- Оставляет нижние поля и кнопки над плавающим `SaveBar` в `AppShell`, `Drawer` и `Dialog`.
- Добавляет `Drawer size="medium"` шириной 600 px.
- Рисует обводку фокуса внутри кнопок ячеек таблицы графика.

## 0.24.0

- Добавляет четырехтональный `Notice` и компактный `ActorChip` для пользователей и системных учетных записей.
- Добавляет сортировку, итоги по строкам и выбор целой строки в таблице графика. Закрепляет шапку и уплотняет отметку незавершенного сбора.
- Использует название и видимое описание в доступном имени действий `ActionList`.
- Добавляет варианты оформления для `PageSurfaceHeader`, `StatTile`, `StatusBadge`, `KeyValueGrid` и `MetadataChip`.
- Поддерживает пустое значение варианта в `Select`, блокировку закрытия в `Drawer` и нижний отступ под плавающим `SaveBar` в модальных формах.
- Сохраняет полные подписи контраста в настройках и переносит длинные строки в `RadioOptionCard`.

## 0.23.0

- Render `ToastProvider` notifications above open Radix `Dialog`, `Drawer`, and `ConfirmDialog` surfaces while preserving mounted toast DOM nodes, clickability, and focus restoration across nested modals.
- Extend `StatTile` with `iconPosition?: 'start' | 'end'` (defaulting to `'start'` for interactive tiles) and compact single-row `layout?: 'stacked' | 'inline'` with long-label truncation.
- Update `@sintezza/platform-ui-react/charts`: disable mouse focus outlines (`accessibilityLayer={false}`), add built-in `Chart | Table` view switching without height jumps to `ChartCard` and `TimeSeriesChart`, support sign-aware stacked bars (`stackOffset="sign"`), and add categorical `BarChart` (horizontal/vertical, selection sync, non-overlapping zero markers, table mode).
- Add `style?: 'compact' | 'long'` to `RelativeTime`, `collapseThreshold` to `ExpandableError`, labeled `children` and `variant` to `CopyButton`, `busy` to `DataTable`, `confirmLogout?: boolean` to `AccountMenu`, and empty-track rendering for zero-value interactive `SegmentedMeter`.

## 0.22.2

- Fix interactive `SegmentedMeter` track geometry (flat seams with rounded outer ends), add bidirectional strip/legend hover highlighting (including with no active selection), and add optional `animated?: boolean` shimmer respecting `ui-motion-reduce`.
- Refine `Toast` action buttons (`outline` and `ghost`) for compact inline rendering.
- Synchronize `NotificationBell` unread count with `ToastProvider`: visible on-screen toasts do not inflate the badge, manual/programmatic dismissals mark entries read, and only auto-expired or overflow notifications increment the unread count.

## 0.22.1

- Derive `TimeRangePicker` calendar first weekday from the base language tag (Monday for `ru`, `ru-RU`, `uz`, `uz-Latn-UZ`, `uz-UZ`) and align `Home`/`End` navigation.
- Extend `AboutReleaseNoteSource` TypeScript type to accept optional `uz` entries while preserving `{ ru, en }` compatibility.

## 0.22.0

- Export `plural` and the `PluralForms` type from the package root and `@sintezza/platform-ui-react/i18n`.

## 0.21.0

- Применяет единое затемнение в настройках первого запуска и туре. Тур выделяет цель скругленным вырезом, связывает ее с карточкой и показывает прогресс шагов.
- Показывает штатные пользовательские палитры в меню аккаунта и настройках первого входа.
- Добавляет `Countdown` и приостанавливает обновление таймеров в скрытой вкладке.
- Добавляет группы в `Select`, тип `change` в `DiffBlock` и компонент `ChangeMark`.
- Размещает `Dialog` над плавающим `SaveBar` без увеличения отступа в содержимом. В подтверждении `SaveBar` показывает подсказку, копирует ожидаемый текст и сравнивает значения без крайних пробелов.
- Использует `alertdialog` для опасного подтверждения и добавляет состояние проверки и повторную попытку в `SecretRevealDialog`.
- Добавляет `DataTable.focusRow`, сохраняет ширину столбца только при смещении ручки.
- Добавляет недельные интервалы и настройку итогов в `ChartCard`, а также `sidebarStatus` в `AppShell`.

## 0.20.1

- Показывает относительное время в одну строку с табличными цифрами.
- Использует видимую ширину крайней колонки `DataTable` при изменении размера и в `aria-valuenow`.

## 0.20.0

- Добавляет опциональный сворачиваемый режим `SearchInput` с возвратом фокуса на кнопку поиска.
- Выравнивает `SidebarSearchTrigger` с пунктами навигации в сайдбаре и мобильном Drawer.

- Добавляет `ApiReference` с группировкой по разделам и пути, поиском и копированием.
- Переводит информационные статусы на `--info` и добавляет тон `info` в `ProgressBar`.
- Смягчает выделение активного сегмента и легенды в `SegmentedMeter`.
- Защищает `DataTable` от случайного открытия строки при работе с контролами и выделении текста. Добавляет опциональный `rowChevron` и растягивает таблицу с ресайзом колонок на ширину контейнера.

## 0.19.1

- Поддерживает точное положение рамки OnboardingTour во время въезда Drawer и Dialog.
- Программный `dismiss(id)` удаляет бессрочное уведомление с действием `keepOpen: true` из NotificationBell даже после ручного закрытия тоста.

## 0.19.0

- Добавляет `./charts` с временным графиком, карточкой с итогами и компактным трендом. Recharts подключается как опциональная зависимость.
- Добавляет `TargetSelector` с адаптивными карточками, поиском и фильтрами.
- Уплотняет `AccountMenu` и `AppSwitcher` в узкой шапке.
- Добавляет `SaveBar placement="drawer"`, `summary` и `targetLabel`.
- Поднимает всплывающие панели над уведомлениями.
- Добавляет `createAppSwitcherItems` и `RemoteAppIcon`.

## 0.18.1

- Использует вес 600 для `b` и `strong`.
- Пропускает CopyButton и обертку подсказки отключенной кнопки при начальном автофокусе. Подсказка доступна по Tab.
- Центрирует текст пустой таблицы DataTable.
- Добавляет `span` для элементов KeyValueGrid, чтобы длинные значения могли занимать всю строку.
- Сохраняет действия `keepOpen: true` у бессрочных уведомлений в NotificationBell после закрытия тоста и очистки ленты.
- Показывает Tooltip при наведении или клавиатурном фокусе. Автофокус при открытии Drawer или Dialog мышью оставляет подсказку закрытой.

- Оформляет SegmentedControl как переключатель языка в меню профиля, смягчает рамку меню и выравнивает полосу активной вкладки по нижнему разделителю.
- Добавляет `enabled` для контекстных туров. При повторном включении тур может снова искать цель. При совпадении селектора с несколькими элементами используется первый видимый.
- Добавляет отключение автоматических подсказок через `dismissAll()`, ручной запуск доступного тура через `startTour(id)` и сброс истории через `resetOnboarding()`.

- Использует в стартовом окне те же настройки, что и в меню профиля: режим оформления, палитру, контраст, анимации, язык и часовой пояс. Escape и кнопка «Назад» возвращают фокус к настройке палитры или времени. Меню из четырех и более языков поддерживает строгий CSP.

## 0.18.0

- SaveBar поддерживает точное текстовое подтверждение и сворачиваемое поле необязательной причины.
- Добавляет состояние загрузки и вариант предупреждения у Button, форматированные значения и единицы измерения у StatTile.
- Добавляет HelpTip, Breadcrumbs, секции и счетчики SidebarNav, а также опциональную нижнюю навигацию AppShell.
- Добавляет историю уведомлений и NotificationBell. SaveBar может предупреждать о выходе со страницы и использует мягкий акцентный отклик при попытке закрыть диалог.
- Выравнивает типографику заголовков DataTable и делает закрепленную шапку непрозрачной. Enter и Space на строке активируют строку в фокусе. Клики по вложенным действиям сохраняют выбор строки.
- Приостанавливает команды списка при открытом Popover. Тур сохраняет управление при переходе к цели внутри Dialog, а отдельное стартовое окно запоминает язык и часовой пояс.
- Выравнивает обводки основных контролов и удерживает область прокрутки широкой таблицы внутри DataTable.
- Добавляет выбор сегментов SegmentedMeter, useListHotkeys и клавиатурный выбор строк DataTable.
- Добавляет статус точки фавикона и счетчик в заголовке вкладки.
- Добавляет стартовое окно, обзор интерфейса и подсказки для новых функций.

## 0.17.4

- Передает вертикальную прокрутку от DataTable к странице на границе таблицы и убирает зарезервированный отступ справа от шапки AppShell.
- Поддерживает физические клавиши и последовательности в `useHotkeys` при смене раскладки.
- Защищает несохраненные изменения в Drawer и Dialog. При попытке закрытия открытая SaveBar привлекает внимание. Передайте `preventCloseWhenDirty={false}`, чтобы оставить обычное закрытие.
- Добавляет тумблер «Анимации» в AccountMenu и уменьшает высоту SegmentedControl на десктопе, сохраняя сенсорные цели.
- Выравнивает базовые поля и кнопки по высоте 32 px на десктопе, сохраняя сенсорные цели.
- Выносит всплывающие элементы из разметки страницы, чтобы открытие не сдвигало шапку и соседние элементы.

## 0.17.3

- Смена темы в меню аккаунта проявляется от точки переключения с дымчатой кромкой. Переход поддерживает строгий CSP и завершается при вводе, клике вне меню, изменении размеров окна или уходе вкладки в фон.

## 0.17.2

- Дает диалогам `Combobox` и `MultiCombobox` доступное имя. Свое имя можно передать через `contentAriaLabel`.
- Размещает подсказку `AccountMenu` внутри диалога, сохраняя позицию при CSS-трансформациях.
- Добавляет `onDraftValidityChange` в `DateTimeInput` для отслеживания валидности ручного ввода.
- Приостанавливает прокрутку неактивной области `Drawer` при открытом `Select`.

## 0.17.1

- Закрывает меню SplitButton при отключении, сохраняет доступность альтернатив при загрузке.
- Ограничивает ширину колонки в DataTable с включенным ресайзом, чтобы заголовок и ручка оставались в пределах столбца.
- Корректирует позиционирование Tooltip и DropdownMenu во вложенных областях с CSS-трансформацией.
- Открывает справку по символу `?` и по Shift+Slash в других раскладках.
- Экспортирует Motion-компонент и хуки через `@sintezza/platform-ui-react/motion`.
- Резервирует место для обычного вертикального скроллбара в AppShell, Drawer и Dialog.
- Добавляет `RelativeTime` и `useTimeFormat` с часовым поясом приложения и активным языком.
- Исправляет размещение `Tooltip` в landmark и доступность фона при открытом `Select`.
- Добавляет `TagInput`, `BulkActionBar` и `ShortcutHelpDialog`. Расширяет `SplitButton` и регистрацию сочетаний в `useHotkeys`.
- Добавляет в `DataTable` изменение ширины столбцов и сохранение ширины и сортировки.

## 0.17.0

- Обновлены Motion до 15.0, Tinykeys до 4.0, TanStack Table до 9.3 и NumberFlow до 0.6.
- Для `DataTable` импортируйте `ColumnDef<Row>` и типы состояния из `@sintezza/platform-ui-react/data-table` или корня пакета. В колонках с явным алгоритмом сортировки замените `sortingFn` на `sortFn`. Пользовательским колонкам доступны `column.getCanFilter()`, `column.getSize()` и `row.getIsSelected()`.
- Spotlight поддерживает мышь и стилус на гибридных устройствах. Публичные `spotlightHandlers`, `moveSpotlight` и `clearSpotlight` подключают эффект к своим карточкам с классом `ui-spotlight`. Касание и уход указателя скрывают градиент.

## 0.16.7

- Фиксирует высоту шапки сайдбара на 56 px. Добавляет слот `sidebarSearch`, кнопку `SidebarSearchTrigger` и соответствующий вариант триггера `CommandPalette`.
- Добавляет в `AccountMenu` палитру Violet и переключатель для языков приложения.
- Добавляет слот `headerActions` для действий рядом с кнопкой закрытия `Dialog`.
- Показывает допустимые границы в `DateTimeInput` и сохраняет черновик даты личного API-ключа при фоновой проверке владельца.
- Обновляет зависимости Radix UI, Tailwind Merge и TanStack Virtual.

## 0.16.6

- Сохраняет минимальный размер области нажатия кнопок палитры в `AccountMenu` на уровне 24×24 CSS px на десктопе (независимо от корневого `font-size`) и 44×44 px на сенсорных экранах с переносом строк без переполнения.

## 0.16.5

- Возвращает кнопку перевыпуска (`Rotate`) для просроченных личных API-ключей (`expired`), сохраняя скрытие для отозванных (`revoked`).

## 0.16.4

- Уплотняет меню профиля и добавляет применение недавних пользовательских тем в один клик. Выбор часового пояса открывается отдельным экраном в том же поповере. Живые часы доступны в подсказке и в заголовке экрана.
- Закрывает `Tooltip` при нажатии мышью или касании, в том числе вне элемента с подсказкой.
- Добавляет цветовое поле, ввод HEX и предпросмотр в редактор пользовательских тем.
- Сохраняет три недавние темы с быстрым применением и удалением из списка.
- Использует общие компоненты выбора роли и даты в форме выпуска личного API-ключа.

- Заменяет текстовые действия с личными API-ключами на иконки с подсказками.
- Сохраняет предельный пресет срока действия и округляет выбранную дату вниз до минуты.
- Учитывает часовой пояс приложения и сохраняет фокус поля имени при фоновом обновлении списка.
- Сохраняет точный срок пресета при переводе часов назад.
- Разрешает показ и копирование секрета только после свежей проверки владельца ключа.
- Показывает имя рядом с аватаром в обоих вариантах AccountTrigger. Роль и почта доступны в открытом меню профиля.

## 0.16.3

- Добавляет опциональный переключатель приложений в шапку SessionStatePage.

## 0.16.2

- Добавляет переключатель приложений в шапку сайдбара AppShell с отдельным слотом для действия.
- Выравнивает название в AppSwitcher по левому краю и добавляет вариант brand с логотипом и переносом заголовка.
- Унифицирует состояния кнопки профиля в сайдбаре и верхней панели.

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
