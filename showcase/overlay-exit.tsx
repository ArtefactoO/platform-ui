import { Button, Drawer, Input, Modal } from '@heroui/react'
import { PlatformProvider, useHeroUIExitGuard } from '@sintezza/platform-ui-react'
import { useState, type ReactNode } from 'react'

function StandaloneGuard({ children }: { children: ReactNode }) {
  useHeroUIExitGuard()
  return children
}

export function OverlayExitFixture({ standalone = false }: { standalone?: boolean }) {
  const Provider = standalone ? StandaloneGuard : PlatformProvider
  const [internalCount, setInternalCount] = useState(0)
  const [backgroundCount, setBackgroundCount] = useState(0)
  const [openWindow, setOpenWindow] = useState<'modal' | 'drawer' | null>(null)
  const activate = () => setInternalCount(value => value + 1)

  return (
    <Provider>
      <main>
        <h1>Проверка выхода окон</h1>
        <output data-exit-count>{internalCount}</output>
        <output data-background-count>{backgroundCount}</output>
        <Input aria-label="Поле страницы" />
        <Button
          size="sm"
          data-exit-background
          style={{ position: 'fixed', left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}
          onPress={() => setBackgroundCount(value => value + 1)}
        >Действие на странице</Button>
        <Modal isOpen={openWindow === 'modal'} onOpenChange={open => setOpenWindow(open ? 'modal' : null)}>
          <Button size="sm">Открыть редактор</Button>
          <Modal.Backdrop>
            <Modal.Container placement="center">
              <Modal.Dialog>
                <Modal.Header><Modal.Heading>Редактор</Modal.Heading></Modal.Header>
                <Modal.Body>
                  <Input aria-label="Поле окна" />
                  <Button size="sm" onPress={activate}>Добавить нижнюю панель</Button>
                </Modal.Body>
                {internalCount > 0 && <Modal.Footer>Нижняя панель</Modal.Footer>}
              </Modal.Dialog>
            </Modal.Container>
          </Modal.Backdrop>
        </Modal>
        <Drawer isOpen={openWindow === 'drawer'} onOpenChange={open => setOpenWindow(open ? 'drawer' : null)}>
          <Button size="sm">Открыть панель</Button>
          <Drawer.Backdrop>
            <Drawer.Content placement="right">
              <Drawer.Dialog>
                <Drawer.Header><Drawer.Heading>Панель</Drawer.Heading></Drawer.Header>
                <Drawer.Body>
                  <Input aria-label="Поле окна" />
                  <Button size="sm" onPress={activate}>Добавить нижнюю панель</Button>
                </Drawer.Body>
                {internalCount > 0 && <Drawer.Footer>Нижняя панель</Drawer.Footer>}
              </Drawer.Dialog>
            </Drawer.Content>
          </Drawer.Backdrop>
        </Drawer>
      </main>
    </Provider>
  )
}
