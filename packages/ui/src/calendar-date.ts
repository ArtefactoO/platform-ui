type CalendarBasis = 'local' | 'utc'

export function startOfDay(date: Date, basis: CalendarBasis = 'local'): Date {
  const day = new Date(date)
  if (basis === 'utc') day.setUTCHours(0, 0, 0, 0)
  else day.setHours(0, 0, 0, 0)
  return day
}

export function addDays(date: Date, count: number, basis: CalendarBasis = 'local'): Date {
  const day = new Date(date)
  if (basis === 'utc') day.setUTCDate(day.getUTCDate() + count)
  else day.setDate(day.getDate() + count)
  return day
}

export function startOfMonth(date: Date, offset = 0, basis: CalendarBasis = 'local'): Date {
  const month = startOfDay(date, basis)
  if (basis === 'utc') {
    month.setUTCDate(1)
    month.setUTCMonth(month.getUTCMonth() + offset)
  } else {
    month.setDate(1)
    month.setMonth(month.getMonth() + offset)
  }
  return month
}

export function calendarWeekOffset(date: Date, firstWeekday: number, basis: CalendarBasis = 'local'): number {
  const weekday = basis === 'utc' ? date.getUTCDay() : date.getDay()
  return (weekday - firstWeekday + 7) % 7
}

export function calendarMonth(date: Date, firstWeekday: number, basis: CalendarBasis = 'local') {
  const month = startOfMonth(date, 0, basis)
  const nextMonth = startOfMonth(month, 1, basis)
  const last = addDays(nextMonth, -1, basis)
  const days = basis === 'utc' ? last.getUTCDate() : last.getDate()
  const offset = calendarWeekOffset(month, firstWeekday, basis)
  return {
    month,
    nextMonth,
    calendarStart: addDays(month, -offset, basis),
    weekCount: Math.ceil((offset + days) / 7),
    days,
  }
}
