# Компоненты, тема и проверка UI

Используйте `@heroui/react` для кнопок, полей, списков, вкладок и модальных окон. Для разметки используйте HTML и семантические классы Tailwind. В HeroUI 3.2.9 `Switch.Content` и `Checkbox.Content` оборачивают и `Control`, и `Label`, чтобы клик работал по самому контролу и по подписи.

В `@sintezza/platform-ui-react` находятся платформенные сценарии. Начните с `PlatformProvider` и `AppShell`. Для редактирования подключите `SaveBar`, для уведомлений подключите `ToastProvider` и `NotificationBell`.

Для входа в новый раздел используйте `PageTransition` со стабильным ключом маршрута. Во время активного тура раздел сразу занимает финальное положение.

В CSS приложения задайте порядок слоев и подключите платформенный пакет. Его собранный CSS включает HeroUI, токены Core и IBM Plex.

```css
@layer theme, base, platform-ui, components, utilities;
@import "tailwindcss";
@import "@sintezza/platform-ui-react/styles.css" layer(platform-ui);
@import "@sintezza/platform-ui-react/tailwind-theme.css";
@source "../node_modules/@sintezza/platform-ui-react/dist";
```

Обязательная директива `@source` добавляет классы пакета в слой утилит приложения, где `lg:flex` сайдбара на широком экране перекрывает `.hidden`.
Импорт `tailwind-theme.css` подключает семантические токены и варианты движения для генерации этих утилит.

Используйте семантические токены, например `var(--text)`, `var(--panel)` и `var(--focus)`. Укажите одинаковые ключи темы для `theme-init.js` и `PlatformProvider`.

## Контролы и вкладки

Задайте `Tabs.List` классы `w-fit max-w-full` и добавьте их на `Tabs.ListContainer`, если используете его для прокрутки. Подложка окрашена на контейнере и должна заканчиваться у последней вкладки. Сочетание `w-full` на списке и `flex-1` на вкладках растягивает ее на весь экран.

```tsx
import { Checkbox, Label, Switch } from '@heroui/react'

function QueueControls({ jobName }: { jobName: string }) {
  return (
    <>
      <Switch defaultSelected>
        <Switch.Content>
          <Switch.Control><Switch.Thumb /></Switch.Control>
          <Label>Автозапуск</Label>
        </Switch.Content>
      </Switch>
      <Checkbox>
        <Checkbox.Content>
          <Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>
          <Label className="sr-only">Выбрать задание «{jobName}»</Label>
        </Checkbox.Content>
      </Checkbox>
    </>
  )
}
```

## Подтверждение в Modal и Drawer

У правой панели задайте ширину на `Drawer.Dialog`, например `className="w-[min(44rem,100vw)] max-w-full"`. Сохраните у `Drawer.Content` ширину 100% и `justify-content: flex-end`, чтобы правая граница панели совпадала с краем экрана.

В `PlatformProvider` встроена защита закрывающихся HeroUI Modal и Drawer. CSS сохраняет слой целью указателя, а обработчик перехватывает ввод до его передачи элементам окна. После анимации React Aria возвращает фокус к инициатору. Если приложение собирает провайдеры самостоятельно, вызовите `useHeroUIExitGuard()` из `@sintezza/platform-ui-react` один раз в корневом компоненте и подключите CSS выше.

Храните `isOpen` в состоянии, передайте setter в `onOpenChange` и оставляйте окно вместе с кнопкой открытия в дереве при закрытии. При открытии сохраните ID и ревизию записи, если данные обновляются в фоне. Подтверждайте действие по сохраненным значениям и отменяйте подтверждение при смене ревизии.

```tsx
import { Button, Drawer } from '@heroui/react'
import { useState } from 'react'

function ConfirmCancel({ onConfirm }: { onConfirm: () => void }) {
  const [open, setOpen] = useState(false)

  return (
    <Drawer isOpen={open} onOpenChange={setOpen}>
      <Button>Отменить задание</Button>
      <Drawer.Backdrop>
        <Drawer.Content placement="right">
          <Drawer.Dialog className="w-[min(44rem,100vw)] max-w-full">
            <Drawer.Header><Drawer.Heading>Отменить задание?</Drawer.Heading></Drawer.Header>
            <Drawer.Body>Задание будет удалено из очереди.</Drawer.Body>
            <Drawer.Footer>
              <Button slot="close" variant="outline">Оставить в очереди</Button>
              <Button variant="danger" isDisabled={!open} onPress={() => {
                if (!open) return
                setOpen(false)
                onConfirm()
              }}>Отменить задание</Button>
            </Drawer.Footer>
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>
    </Drawer>
  )
}
```

Для модального окна используйте `Modal`, `Modal.Backdrop`, `Modal.Container placement="center"` и соответствующие слоты `Modal`. Проверьте с клавиатуры, что Escape закрывает окно, возвращает фокус к кнопке открытия и сохраняет задание.

## Ход операций

Передавайте в `getItemId` стабильный ID операции, чтобы обновления фазы сохраняли строку и ее фокус. Показывайте процент только при наличии числового значения. При неизвестном проценте оставьте `StageProgress` для подписи и причины, а для шкалы используйте `ProgressBar isIndeterminate` без значения. Подписи передавайте из каталога приложения.

```tsx
import { ProgressBar } from '@heroui/react'
import { ActiveOperationsPanel, StageProgress } from '@sintezza/platform-ui-react'
import { useReducedMotion } from '@sintezza/platform-ui-react/motion'

type Operation = { id: string; phase: string; reason?: string; percent?: number }

function RunningJobs({ operations }: { operations: readonly Operation[] }) {
  const reducedMotion = useReducedMotion()
  return (
    <ActiveOperationsPanel title="В работе" items={operations} getItemId={operation => operation.id}
      renderItem={({ phase, reason, percent }) => (
        <>
          <StageProgress label={phase} reason={reason} value={percent} showTrack={percent !== undefined} />
          {percent === undefined && (
            <ProgressBar aria-label={phase} isIndeterminate size="sm">
              <ProgressBar.Track>
                <ProgressBar.Fill style={reducedMotion ? { animation: 'none' } : undefined} />
              </ProgressBar.Track>
            </ProgressBar>
          )}
        </>
      )}
    />
  )
}
```

Панель и `StageProgress` учитывают общую настройку движения автоматически. `useReducedMotion()` применяет ее и к неопределенной шкале HeroUI.

## Проверка стека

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
