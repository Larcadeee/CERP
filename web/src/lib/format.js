const MINUTE = 60_000

export function minutesSince(iso, now = Date.now()) {
  if (!iso) return null

  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / MINUTE))
}

export function secondsSince(iso, now = Date.now()) {
  if (!iso) return null

  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000))
}

export function clockFromSeconds(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds ?? 0))
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60

  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function durationLabel(minutes) {
  if (minutes === null || minutes === undefined) return '—'

  const value = Math.max(0, Math.round(minutes))

  if (value < 1) return 'under a minute'
  if (value < 60) return `${value} min`

  const hours = Math.floor(value / 60)
  const rest = value % 60

  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`
}

export function relativeTime(iso, now = Date.now()) {
  if (!iso) return '—'

  const seconds = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000))

  if (seconds < 45) return 'just now'

  const minutes = Math.round(seconds / 60)

  if (minutes < 60) return `${minutes} min ago`

  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60

  if (hours < 24) return rest === 0 ? `${hours} hr ago` : `${hours} hr ${rest} min ago`

  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function clockTime(date = new Date()) {
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false })
}

export function clockWithSeconds(date = new Date()) {
  return date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
}

export function dateTimeLabel(iso) {
  if (!iso) return '—'

  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

export function coordinateLabel(latitude, longitude) {
  if (latitude === null || latitude === undefined || longitude === null || longitude === undefined) {
    return 'No fix'
  }

  return `${Number(latitude).toFixed(5)}, ${Number(longitude).toFixed(5)}`
}

export function titleCase(value) {
  if (!value) return ''

  return value.replace(/_/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase())
}
