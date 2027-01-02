import {
  Button, Calendar, Checkbox, ComboBox, DateField, DatePicker, Drawer, Input,
  Label, ListBox, Select, Switch, Tabs, TextField, ToggleButton,
} from '@heroui/react'

export function NativeControls() {
  return (
    <Tabs aria-label="Примеры контролов">
      <Tabs.ListContainer className="w-fit max-w-full">
        <Tabs.List aria-label="Разделы контролов" className="w-fit max-w-full">
          <Tabs.Tab id="fields">Поля<Tabs.Indicator /></Tabs.Tab>
          <Tabs.Tab id="toggles">Переключатели<Tabs.Indicator /></Tabs.Tab>
        </Tabs.List>
      </Tabs.ListContainer>
      <Tabs.Panel id="fields" className="fixture-fields">
        <TextField name="job">
          <Label>Имя задания</Label>
          <Input fullWidth placeholder="Проверка очереди" />
        </TextField>
        <Select placeholder="Выберите окружение" defaultValue="test">
          <Label>Окружение</Label>
          <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
          <Select.Popover>
            <ListBox>
              <ListBox.Item id="test">Тестовое<ListBox.ItemIndicator /></ListBox.Item>
              <ListBox.Item id="prod">Рабочее<ListBox.ItemIndicator /></ListBox.Item>
            </ListBox>
          </Select.Popover>
        </Select>
        <ComboBox menuTrigger="focus">
          <Label>Очередь</Label>
          <ComboBox.InputGroup><Input fullWidth placeholder="Найти очередь" /><ComboBox.Trigger /></ComboBox.InputGroup>
          <ComboBox.Popover>
            <ListBox>
              <ListBox.Item id="sync" textValue="Синхронизация">Синхронизация<ListBox.ItemIndicator /></ListBox.Item>
              <ListBox.Item id="exports" textValue="Экспорт">Экспорт<ListBox.ItemIndicator /></ListBox.Item>
            </ListBox>
          </ComboBox.Popover>
        </ComboBox>
        <DatePicker>
          <Label>Дата запуска</Label>
          <DateField.Group fullWidth>
            <DateField.Input>{segment => <DateField.Segment segment={segment} />}</DateField.Input>
            <DateField.Suffix><DatePicker.Trigger><DatePicker.TriggerIndicator /></DatePicker.Trigger></DateField.Suffix>
          </DateField.Group>
          <DatePicker.Popover>
            <Calendar aria-label="Календарь запуска">
              <Calendar.Header>
                <Calendar.Heading />
                <Calendar.NavButton slot="previous" aria-label="Предыдущий месяц" />
                <Calendar.NavButton slot="next" aria-label="Следующий месяц" />
              </Calendar.Header>
              <Calendar.Grid>
                <Calendar.GridHeader>{day => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}</Calendar.GridHeader>
                <Calendar.GridBody>{date => <Calendar.Cell date={date} />}</Calendar.GridBody>
              </Calendar.Grid>
            </Calendar>
          </DatePicker.Popover>
        </DatePicker>
        <ToggleButton size="sm">Повторять запуск</ToggleButton>
      </Tabs.Panel>
      <Tabs.Panel id="toggles" className="fixture-fields">
        <Switch defaultSelected>
          <Switch.Content><Switch.Control><Switch.Thumb /></Switch.Control><Label>Автозапуск</Label></Switch.Content>
        </Switch>
        <Checkbox defaultSelected>
          <Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control><Label>Проверять очередь</Label></Checkbox.Content>
        </Checkbox>
        <Drawer>
          <Button size="sm" variant="outline">Открыть панель</Button>
          <Drawer.Backdrop>
            <Drawer.Content placement="right">
              <Drawer.Dialog className="w-[min(44rem,100vw)] max-w-full">
                <Drawer.Header><Drawer.Heading>Очередь заданий</Drawer.Heading></Drawer.Header>
                <Drawer.Body><p>Здесь появятся запланированные запуски.</p></Drawer.Body>
                <Drawer.Footer><Button slot="close" size="sm" variant="outline">Закрыть панель</Button></Drawer.Footer>
              </Drawer.Dialog>
            </Drawer.Content>
          </Drawer.Backdrop>
        </Drawer>
      </Tabs.Panel>
    </Tabs>
  )
}
