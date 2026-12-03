export const colors = {
  ink: '#101828',
  inkSoft: '#475467',
  inkFaint: '#98A2B3',
  paper: '#F7F8FA',
  surface: '#FFFFFF',
  line: '#E4E7EC',
  lineStrong: '#D0D5DD',
  critical: '#D92D20',
  high: '#DC6803',
  moderate: '#1570EF',
  low: '#667085',
  live: '#FDB022',
  ok: '#039855',
  accept: '#0E9F6E',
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

export const dutyOptions = [
  { value: 'available', label: 'Available' },
  { value: 'unavailable', label: 'Unavailable' },
  { value: 'offline', label: 'Off duty' },
]

/** The next step a responder can take on an assignment. */
export const nextStep = (assignmentStatus) =>
  ({
    pending: { label: "I'll respond", status: 'accepted', tone: 'accept' },
    accepted: { label: 'Start driving', status: 'en_route', tone: 'primary' },
    en_route: { label: 'I am on scene', status: 'arrived', tone: 'primary' },
    arrived: { label: 'Mark complete', status: 'completed', tone: 'primary' },
  })[assignmentStatus] ?? null
