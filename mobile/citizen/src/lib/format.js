export function minutesSince(iso) {
  if (!iso) return null

  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000))
}

export function clockFromSeconds(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds ?? 0))
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60

  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function elapsedLabel(iso) {
  const minutes = minutesSince(iso)

  if (minutes === null) return '—'
  if (minutes < 1) return 'under a minute ago'
  if (minutes < 60) return `${minutes} min ago`

  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60

  return rest === 0 ? `${hours} hr ago` : `${hours} hr ${rest} min ago`
}

export function clockLabel(iso) {
  if (!iso) return '—'

  return new Date(iso).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

export function coordinatesLabel(latitude, longitude) {
  if (latitude === null || latitude === undefined) return 'No location yet'

  return `${Number(latitude).toFixed(5)}, ${Number(longitude).toFixed(5)}`
}

export function titleCase(value) {
  return String(value ?? '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase())
}

function toRadians(degrees) {
  return (degrees * Math.PI) / 180
}

export function distanceKm(from, to) {
  if (!from?.latitude || !to?.latitude) return null

  const deltaLat = toRadians(to.latitude - from.latitude)
  const deltaLng = toRadians(to.longitude - from.longitude)
  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.sin(deltaLng / 2) ** 2 * Math.cos(toRadians(from.latitude)) * Math.cos(toRadians(to.latitude))

  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)))
}

export function distanceLabel(km) {
  if (km === null || km === undefined) return '—'
  if (km < 1) return `${Math.round(km * 1000)} m`

  return `${km.toFixed(km < 10 ? 1 : 0)} km`
}
