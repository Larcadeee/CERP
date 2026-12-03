export const colors = {
  ink: '#101828',
  inkSoft: '#475467',
  inkFaint: '#98A2B3',
  paper: '#F6F7F9',
  surface: '#FFFFFF',
  line: '#E4E7EC',
  lineStrong: '#D0D5DD',
  critical: '#E8483C',
  high: '#DC6803',
  moderate: '#1570EF',
  low: '#667085',
  live: '#FDB022',
  ok: '#039855',
  accent: '#2E9BAF',
  accentSoft: '#E6F4F7',
  white: '#FFFFFF',
}

export const severityColor = (value) =>
  ({ critical: colors.critical, high: colors.high, moderate: colors.moderate, low: colors.low })[value] ??
  colors.low

export const statusColor = (value) =>
  ({
    reported: colors.ink,
    verified: colors.moderate,
    dispatched: colors.high,
    en_route: colors.high,
    on_scene: colors.critical,
    resolved: colors.ok,
    cancelled: colors.lineStrong,
  })[value] ?? colors.ink

export const severityLabel = (value) =>
  ({ critical: 'Critical', high: 'High', moderate: 'Moderate', low: 'Low' })[value] ?? 'Moderate'

export const STEPS = [
  { value: 'reported', label: 'Report received' },
  { value: 'verified', label: 'Verified by dispatch' },
  { value: 'dispatched', label: 'Unit dispatched' },
  { value: 'en_route', label: 'Unit en route' },
  { value: 'on_scene', label: 'Responders on scene' },
  { value: 'resolved', label: 'Resolved' },
]
