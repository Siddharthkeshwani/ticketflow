const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

export function displayDate(value: string | null) {
  if (!value) return '—'
  const date = new Date(value.length === 10 ? value + 'T00:00:00' : value)
  return Number.isNaN(date.valueOf()) ? '—' : dateFormatter.format(date)
}

export function overdue(value: string | null) {
  if (!value) return false
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  return new Date(value + 'T00:00:00') < now
}

export function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase()
}

export function pageNumber(value: string | null) {
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= 100_000 ? parsed : 1
}
