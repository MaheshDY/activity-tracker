import { format, isToday, parseISO } from 'date-fns'

export function formatDate(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

export function getDaysInMonth(year: number, month: number): Date[] {
  const days: Date[] = []
  const date = new Date(year, month, 1)
  while (date.getMonth() === month) {
    days.push(new Date(date))
    date.setDate(date.getDate() + 1)
  }
  return days
}

export function shouldActivityAppearOnDate(
  frequency: 'daily' | 'weekly',
  daysOfWeek: number[] | null,
  date: Date
): boolean {
  if (frequency === 'daily') return true
  if (!daysOfWeek || daysOfWeek.length === 0) return true
  return daysOfWeek.includes(date.getDay())
}

export function getMonthLabel(year: number, month: number): string {
  return format(new Date(year, month, 1), 'MMMM yyyy')
}
