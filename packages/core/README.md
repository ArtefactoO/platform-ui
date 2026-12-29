# @sintezza/platform-ui-core

Основной импорт содержит палитры, параметры движения, форматирование сообщений и типы. Импорт `@sintezza/platform-ui-core/tokens.css` экспортирует те же палитры как CSS-переменные. `@sintezza/platform-ui-core/fonts.css` содержит IBM Plex Sans и Mono с поддержкой латиницы и кириллицы.

React-интеграции доступны в `@sintezza/platform-ui-core/icons`, `@sintezza/platform-ui-core/i18n` и `@sintezza/platform-ui-core/timezone`. Фабрика `createI18n(messages, options)` возвращает `Provider` и `useI18n`. Внутри провайдера `useUILanguageControl()` дает компонентам выбранный язык, список языков и `setLanguage`. UI-пакеты также предоставляют `LanguageSelect`.

По умолчанию доступны `ru` и `en`. Этот набор задает тип `Language` и результат `useUILanguage()` без параметра типа. Для расширенного набора укажите его в `useUILanguage<Lang>()` или используйте типизированный `useI18n()` из своей фабрики. Передайте `languages` и `defaultLanguage`, чтобы задать языки приложения. `languageNames` задает подписи в переключателях, `locales` задает локали для форматирования. `uiMessages` дополняет встроенные переводы компонентов. Если перевод отсутствует, используется `fallbackLanguage`, затем английская, русская или первая доступная строка. Параметры передаются как `t('key', { name })`.


Классический скрипт [раннего применения темы](../../README.md#быстрый-старт) доступен через `@sintezza/platform-ui-core/theme-init.js`. Он читает валидные значения из общей cookie и локального хранилища. Активный пользовательский акцент применяется до загрузки приложения. Список недавних тем не меняется при загрузке страницы.

`createThemeController(options)` возвращает настройку анимаций в `readPreferences().motion`. Метод `applyMotion` принимает `system`, `on` или `off`. Явный выбор задает `data-motion="full"` или `data-motion="reduced"` на `html`. Ключ `motionStorageKey` по умолчанию равен `${themeStorageKey}-motion`. Для раннего применения нестандартного ключа передайте его в `data-motion-key`.

## Настройки между поддоменами

Для синхронизации языка и часового пояса между поддоменами передайте в `createI18n` и `TimezoneProvider` опцию `cookieDomain`, например `'example.org'`. В приложениях используйте один и тот же `storageKey` для каждой настройки. При загрузке каждый провайдер сначала ищет допустимое значение в cookie, затем в `localStorage` и использует свой параметр по умолчанию, если сохраненного значения нет. Изменения записываются в оба хранилища. Без `cookieDomain` или если адрес приложения не принадлежит указанному домену, используется только `localStorage`.

## Часовой пояс

Модуль `@sintezza/platform-ui-core/timezone` (также реэкспортируется из `@sintezza/platform-ui-core`, `@sintezza/platform-ui-react` и `@sintezza/platform-ui-react/timezone`) задает единый контракт отображения времени:

- `BROWSER_TIMEZONE` (`'browser'`) используется по умолчанию и определяет часовой пояс через `Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'`.
- `TimezoneProvider` принимает `storageKey`, а также необязательные `defaultTimeZone` и `cookieDomain`, сохраняет выбор в `localStorage` и синхронизирует его между вкладками по событию `storage` и при возврате на вкладку. При настроенном `cookieDomain` допустимое значение из cookie имеет приоритет.
- `useTimezone()` возвращает `preference`, `timeZone`, `isBrowser`, `browserTimeZone`, `badgeLabel`, `setPreference`, `formatDateTime` и `formatTime`.
- Хелперы `getBrowserTimeZone`, `resolveTimeZone`, `formatTimeZoneOffset`, `getTimeZoneBadgeLabel`, `listAvailableTimeZones` и `formatDateTimeInTimeZone` доступны вне React.

## Уровни контраста

`themeTokens[palette][mode]` возвращает токены уровня `balanced` по умолчанию. Все варианты доступны через `themeTokensByContrast[contrast][palette][mode]`. `ThemeContrast` принимает `soft`, `balanced` или `high`. Для CSS задайте `data-contrast` на `html`. Для текста ошибки используйте `--danger-text`, для цветного индикатора и заливки используйте `--danger`. Во всех 30 комбинациях палитры, режима и контраста `--line-strong` и `--focus` выдерживают минимум 3.0:1 относительно `--panel` (WCAG 1.4.11).

Цвета графиков доступны через `--ui-chart-1`…`--ui-chart-5` и семантические `--ui-chart-positive`, `--ui-chart-negative`, `--ui-chart-warning`. Они выдерживают контраст 3:1 к `--ui-panel`. Для подписей, сетки, курсора и подсказки есть отдельные токены. В режиме принудительных цветов серии используют системные цвета.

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

## Состояние первого входа

`isFirstRunSetupDone` и `markFirstRunSetupDone` используют ключ `platform-ui:setup-done`. С общим `cookieDomain` завершение первого входа видно на соседних поддоменах. Локальное хранилище служит запасным вариантом.

`readOnboardingState` и `writeOnboardingState` принимают `appId` и необязательный `userId`. Используйте стабильный идентификатор аккаунта, например непрозрачный `sub`. Ключ для `localStorage` включает хэш идентификатора. Состояние хранит ID завершенных туров и просмотренных подсказок.
