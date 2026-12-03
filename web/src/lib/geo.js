const EARTH_RADIUS_KM = 6371

function toRadians(degrees) {
  return (degrees * Math.PI) / 180
}

/**
 * Great-circle distance between two { latitude, longitude } points, in km.
 */
export function distanceKm(from, to) {
  if (!from || !to) return null

  const deltaLat = toRadians(to.latitude - from.latitude)
  const deltaLng = toRadians(to.longitude - from.longitude)
  const lat1 = toRadians(from.latitude)
  const lat2 = toRadians(to.latitude)

  const a =
    Math.sin(deltaLat / 2) ** 2 + Math.sin(deltaLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2)

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)))
}

export function distanceLabel(km) {
  if (km === null || km === undefined || Number.isNaN(km)) return '—'
  if (km < 1) return `${Math.round(km * 1000)} m`

  return `${km.toFixed(km < 10 ? 1 : 0)} km`
}
