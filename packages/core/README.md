# @artefactoo/platform-ui-core

Основной импорт содержит палитры, параметры движения, форматирование сообщений и типы. Импорт `@artefactoo/platform-ui-core/tokens.css` экспортирует те же палитры как CSS-переменные. `@artefactoo/platform-ui-core/fonts.css` содержит IBM Plex Sans и Mono с поддержкой латиницы и кириллицы.

React интеграции доступны в `@artefactoo/platform-ui-core/icons`, `@artefactoo/platform-ui-core/i18n` и `@artefactoo/platform-ui-core/timezone`. Фабрика `createI18n(messages, { storageKey, defaultLanguage })` возвращает `Provider` и `useI18n`. Внутри `Provider` доступен хук `useUILanguageControl()`, который возвращает `{ language, setLanguage } | null` и позволяет встроенным компонентам (например, `AccountMenu`) переключать язык без ручной передачи колбэков. UI-пакеты добавляют собственный `LanguageSelect`. Словарь содержит `ru` и `en` для каждого ключа; параметры передаются как `t('key', { name })`.

## Часовой пояс

Модуль `@artefactoo/platform-ui-core/timezone` (также реэкспортируется из `@artefactoo/platform-ui-core`, `@artefactoo/platform-ui-react` и `@artefactoo/platform-ui-react/timezone`) задает единый контракт отображения времени:

- `BROWSER_TIMEZONE` (`'browser'`) используется по умолчанию и определяет часовой пояс через `Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'`.
- `TimezoneProvider` принимает `storageKey` и необязательный `defaultTimeZone`, сохраняет выбор в `localStorage` и синхронизирует его между вкладками по событию `storage`.
- `useTimezone()` возвращает `preference`, `timeZone`, `isBrowser`, `browserTimeZone`, `badgeLabel`, `setPreference`, `formatDateTime` и `formatTime`.
- Хелперы `getBrowserTimeZone`, `resolveTimeZone`, `formatTimeZoneOffset`, `getTimeZoneBadgeLabel`, `listAvailableTimeZones` и `formatDateTimeInTimeZone` доступны вне React.

## Уровни контраста

`themeTokens[palette][mode]` возвращает токены уровня `balanced` по умолчанию. Все варианты доступны через `themeTokensByContrast[contrast][palette][mode]`. `ThemeContrast` принимает `soft`, `balanced` или `high`. Для CSS задайте `data-contrast` на `html`. Для текста ошибки используйте `--danger-text`, для цветного индикатора и заливки используйте `--danger`. Во всех 24 комбинациях палитры, режима и контраста `--line-strong` и `--focus` выдерживают минимум 3.0:1 относительно `--panel` (WCAG 1.4.11).

## Пользовательская тема

`generateTheme({ accent, tintSurfaces, mode, contrast })` принимает HEX-цвет или числовой угол оттенка и возвращает CSS-совместимые HEX-токены. Яркость поверхностей задана в OKLCH. Генератор снижает насыщенность цветов вне sRGB и подбирает контраст текста акцента по итоговым цветам. Текст и семантические цвета берутся из Mono для выбранных режима и контраста. Без параметра `contrast` действует `balanced`.

`serializeTheme({ accent, tintSurfaces })` и `parseTheme(string)` переносят настройки акцента между приложениями. Пример строки: `pui1:#38b88d:1`. Режим оформления и контраст задаются отдельно. Парсер возвращает `null` для неподдерживаемой строки.

Статичные панели отделяются рамкой `--line` без тени. CSS-переменные `--elevation-0`…`--elevation-4` задают шкалу для остальных поверхностей.

| Уровень | Назначение |
| --- | --- |
| 0 | Панели, карточки и таблицы |
| 1 | Подсказки |
| 2 | Всплывающие панели и меню |
| 3 | Dialog и Drawer |
| 4 | Уведомления поверх рабочего интерфейса |

`--shadow-floating` остается псевдонимом уровня 2.

`formatRelative(date, { locale, now })` форматирует время относительно текущего момента. `formatDuration(ms, { locale })` показывает до двух значащих единиц длительности. `formatSmartDateTime(date, { locale, timeZone, now })` показывает часы и минуты для сегодняшней даты, для других дат добавляет число и месяц. Все три функции поддерживают `ru` и `en`.
