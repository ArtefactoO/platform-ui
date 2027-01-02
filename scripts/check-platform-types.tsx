import { Button, Input, Modal } from '@heroui/react'
import {
  ActiveOperationsPanel, PageTransition, StageProgress, PlatformProvider, SaveBar, SegmentedMeter, ToastProvider, useToast,
  FirstRunSetupDialog, MultiCombobox, type PlatformProviderProps,
} from '@sintezza/platform-ui-react'
import { createI18n } from '@sintezza/platform-ui-react/i18n'
import { CommandPalette } from '@sintezza/platform-ui-react/command-palette'
import { MOTION_TRANSITION, PageTransition as MotionPageTransition } from '@sintezza/platform-ui-react/motion'
import { AnimatedNumber } from '@sintezza/platform-ui-react/animated-number'
import { PersonalApiKeysDialog } from '@sintezza/platform-ui-react/personal-api-keys'
import * as platform from '@sintezza/platform-ui-react'

const localization = createI18n({ title: { ru: 'Очередь', en: 'Queue', uz: 'Navbat' } }, {
  languages: ['ru', 'en', 'uz'],
  storageKey: 'fixture-language',
})
const options = {
  i18nProvider: localization.Provider,
  timezone: { storageKey: 'fixture-zone', defaultTimeZone: 'UTC' },
} satisfies Omit<PlatformProviderProps, 'children'>

function Panel() {
  const toast = useToast()
  return (
    <Modal>
      <Button size="sm">Открыть</Button>
      <Modal.Backdrop>
        <Modal.Container>
          <Modal.Dialog>
            <Modal.Heading>Очередь</Modal.Heading>
            <Input aria-label="Имя очереди" />
            <SaveBar open onSave={() => toast.show({ title: 'Готово' })} />
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  )
}

export const panel = <PlatformProvider {...options}><ToastProvider><Panel /></ToastProvider></PlatformProvider>
export const setup = <FirstRunSetupDialog open />
export const meter = <SegmentedMeter segments={[{ id: 'ready', value: 1, tone: 'success' }]} />
export const recipients = <MultiCombobox selected={new Set<string>()} options={[]} label="Получатели" onChange={() => {}} />
export const operations = (
  <PageTransition routeKey="queue">
    <ActiveOperationsPanel title="Выполнение" items={[{ id: 'check', progress: 30 }]}
      getItemId={item => item.id} renderItem={item => <StageProgress label="Проверка" tone="info" value={item.progress} />} />
  </PageTransition>
)
export const page: typeof PageTransition = MotionPageTransition
export const pageTiming: number = MOTION_TRANSITION.page.duration
export const subpaths = { CommandPalette, AnimatedNumber, PersonalApiKeysDialog }

// @ts-expect-error Base buttons are imported from HeroUI.
platform.Button
// @ts-expect-error Modal primitives are imported from HeroUI.
platform.Dialog
// @ts-expect-error Only the platform table is public.
platform.Table
