import React, { useState } from 'react'
import { Button, Dialog, Drawer, NotificationBell, OnboardingTour, ToastProvider, useToast } from '@sintezza/platform-ui-react'

function PatchActions({ language }: { language: string }) {
  const ru = language === 'ru'
  const [surface, setSurface] = useState<'drawer' | 'dialog' | null>(null)
  const [tourOpen, setTourOpen] = useState(false)
  const toast = useToast()
  const Surface = surface === 'dialog' ? Dialog : Drawer
  const title = ru ? 'Проверка задачи' : 'Review task'
  const open = (next: 'drawer' | 'dialog') => {
    setSurface(next)
    setTourOpen(true)
  }
  return <main>
    <div className="header"><h1>{ru ? 'Задачи' : 'Tasks'}</h1><NotificationBell /></div>
    <div className="review-actions">
      <Button onClick={() => open('drawer')}>{ru ? 'Открыть панель' : 'Open drawer'}</Button>
      <Button onClick={() => open('dialog')}>{ru ? 'Открыть диалог' : 'Open dialog'}</Button>
      <Button onClick={() => {
        toast.show({ id: 'queued', message: ru ? 'Задача поставлена в очередь' : 'Task queued' })
        toast.show({
          id: 'running', title: ru ? 'Задача выполняется' : 'Task running', duration: null,
          action: { label: ru ? 'Подробности задачи' : 'Task details', onAct: () => open('drawer'), keepOpen: true },
        })
      }}>{ru ? 'Запустить задачу' : 'Start task'}</Button>
      <Button data-patch-finish="" onClick={() => toast.dismiss('running')}>{ru ? 'Завершить задачу' : 'Finish task'}</Button>
    </div>
    <Surface open={surface !== null} onClose={() => setSurface(null)} title={title}>
      <div className="patch-slide">
        <Button data-patch-target="">{ru ? 'Открыть параметры задачи' : 'Open task settings'}</Button>
      </div>
    </Surface>
    <OnboardingTour open={tourOpen} onFinish={() => setTourOpen(false)} item={{
      id: 'task-tour', kind: 'tour', steps: [{
        id: 'target', target: '[data-patch-target]', title: ru ? 'Параметры задачи' : 'Task settings',
        description: ru ? 'Проверьте параметры задачи.' : 'Review the settings for this task.',
      }],
    }} />
  </main>
}

export function PatchFixture({ language }: { language: string }) {
  return <ToastProvider keepHistory><PatchActions language={language} /></ToastProvider>
}
