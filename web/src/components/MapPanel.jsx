import { useEffect, useMemo, useRef } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, TileLayer, Tooltip, ZoomControl, useMap } from 'react-leaflet'
import { useDispatch } from '../lib/dispatch'

const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
const FALLBACK_CENTER = [14.5995, 120.9842]

const SEVERITY_COLOR = {
  critical: '#d92d20',
  high: '#dc6803',
  moderate: '#1570ef',
  low: '#667085',
}

function incidentIcon(incident, isSelected) {
  const color = SEVERITY_COLOR[incident.severity.value] ?? SEVERITY_COLOR.low
  const size = isSelected ? 22 : 15
  const ring = isSelected
    ? '0 0 0 4px rgba(21,112,239,0.22), 0 0 0 1px rgba(16,24,40,0.3)'
    : '0 0 0 1px rgba(16,24,40,0.25)'

  return L.divIcon({
    className: 'dispatch-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:4px;background:${color};border:2px solid #fff;box-shadow:${ring}"></div>`,
  })
}

function responderIcon(responder) {
  const busy = responder.duty_status?.value !== 'available'
  const background = busy ? '#dc6803' : '#039855'

  return L.divIcon({
    className: 'dispatch-marker',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    html: `<div style="width:24px;height:24px;border-radius:9999px;background:${background};border:2px solid #fff;box-shadow:0 0 0 1px rgba(16,24,40,0.25);display:flex;align-items:center;justify-content:center;color:#fff;font-size:9px;line-height:1">${(responder.unit_code ?? 'U').slice(-2)}</div>`,
  })
}

function AutoFrame({ signature, points }) {
  const map = useMap()
  const lastSignature = useRef(null)

  useEffect(() => {
    if (signature === lastSignature.current) return

    lastSignature.current = signature

    if (points.length === 1) {
      map.setView(points[0], 15)
    } else if (points.length > 1) {
      map.fitBounds(points, { padding: [48, 48], maxZoom: 15 })
    }
  }, [signature, points, map])

  return null
}

function FocusOn({ target }) {
  const map = useMap()
  const lastKey = useRef(null)

  useEffect(() => {
    if (!target) return
    const [key, coordinates] = target

    if (lastKey.current === key) return
    lastKey.current = key

    map.flyTo(coordinates, Math.max(map.getZoom(), 15), { duration: 0.55 })
  }, [target, map])

  return null
}

export default function MapPanel() {
  const { incidents, responders, selectedId, select, meta } = useDispatch()

  const center = meta?.map ? [meta.map.latitude, meta.map.longitude] : FALLBACK_CENTER

  const incidentPoints = useMemo(
    () => incidents.map((incident) => [incident.location.latitude, incident.location.longitude]),
    [incidents]
  )

  const signature = useMemo(
    () => incidents.map((incident) => incident.id).sort((a, b) => a - b).join('|'),
    [incidents]
  )

  const selectedIncident = incidents.find((incident) => incident.id === selectedId) ?? null
  const focusTarget = selectedIncident
    ? [
        `incident-${selectedIncident.id}`,
        [selectedIncident.location.latitude, selectedIncident.location.longitude],
      ]
    : null

  const unitsWithFix = responders.filter((responder) => responder.location && responder.is_active)

  const severityCounts = useMemo(() => {
    const counts = { critical: 0, high: 0, moderate: 0, low: 0 }

    incidents.forEach((incident) => {
      counts[incident.severity.value] = (counts[incident.severity.value] ?? 0) + 1
    })

    return counts
  }, [incidents])

  return (
    <section className="flex h-full min-h-0 flex-col bg-paper p-3">
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl border border-line bg-[#eef2f4]">
        <MapContainer
          center={center}
          zoom={meta?.map?.zoom ?? 13}
          scrollWheelZoom
          zoomControl={false}
          className="absolute inset-0 h-full w-full"
        >
          <TileLayer attribution="&copy; OpenStreetMap contributors" url={TILE_URL} maxZoom={19} />

          <AutoFrame signature={signature} points={incidentPoints} />
          <FocusOn target={focusTarget} />
          <ZoomControl position="bottomright" />

          {incidents.map((incident) => (
            <Marker
              key={`incident-${incident.id}`}
              position={[incident.location.latitude, incident.location.longitude]}
              icon={incidentIcon(incident, incident.id === selectedId)}
              eventHandlers={{ click: () => select(incident.id) }}
            >
              <Tooltip direction="top" offset={[0, -10]} opacity={1}>
                <span className="font-mono text-[11px]">{incident.reference}</span>
                <span className="block max-w-[15rem] text-[11px] leading-snug">{incident.title}</span>
              </Tooltip>
            </Marker>
          ))}

          {unitsWithFix.map((responder) => (
            <Marker
              key={`unit-${responder.id}`}
              position={[responder.location.latitude, responder.location.longitude]}
              icon={responderIcon(responder)}
            >
              <Tooltip direction="top" offset={[0, -12]} opacity={1}>
                <span className="font-mono text-[11px]">{responder.unit_code}</span>
                <span className="block text-[11px]">{responder.duty_status?.label}</span>
              </Tooltip>
            </Marker>
          ))}
        </MapContainer>

        <div className="pointer-events-none absolute top-3 left-3 z-[600] flex flex-wrap items-center gap-2.5 rounded-lg border border-line bg-surface/92 px-2.5 py-1.5 backdrop-blur">
          <span className="font-mono text-[9px] tracking-[0.14em] text-ink-faint uppercase">Incidents</span>
          {Object.entries(severityCounts).map(([severity, count]) => (
            <span key={severity} className="flex items-center gap-1.5 font-mono text-[10px] text-ink-soft">
              <span
                aria-hidden="true"
                style={{ backgroundColor: SEVERITY_COLOR[severity] }}
                className="inline-block size-2 rounded-[2px]"
              />
              {count}
            </span>
          ))}
        </div>

        <div className="pointer-events-none absolute bottom-3 left-3 z-[600] flex items-center gap-2 rounded-lg border border-line bg-surface/92 px-2.5 py-1.5 backdrop-blur">
          <span aria-hidden="true" className="inline-block size-2 rounded-full bg-ok" />
          <span className="font-mono text-[10px] text-ink-soft">{unitsWithFix.length} units tracked</span>
        </div>
      </div>
    </section>
  )
}
