const SEVERITY = {
  critical: { bar: 'bg-critical', text: 'text-critical', dot: 'bg-critical', label: 'Critical' },
  high: { bar: 'bg-high', text: 'text-high', dot: 'bg-high', label: 'High' },
  moderate: { bar: 'bg-moderate', text: 'text-moderate', dot: 'bg-moderate', label: 'Moderate' },
  low: { bar: 'bg-low', text: 'text-low', dot: 'bg-low', label: 'Low' },
}

const STATUS = {
  reported: 'bg-ink',
  verified: 'bg-moderate',
  dispatched: 'bg-high',
  en_route: 'bg-high',
  on_scene: 'bg-critical',
  resolved: 'bg-ok',
  cancelled: 'bg-line-strong',
}

export function severityStyles(value) {
  return SEVERITY[value] ?? SEVERITY.low
}

export function SeverityDot({ severity, className = '' }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block size-2 shrink-0 ${severityStyles(severity).bar} ${className}`}
    />
  )
}

export function StatusTag({ status }) {
  if (!status) return null

  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-soft">
      <span aria-hidden="true" className={`inline-block size-1.5 ${STATUS[status.value] ?? 'bg-ink'}`} />
      {status.label}
    </span>
  )
}

export function DutyTag({ responder }) {
  const duty = responder?.duty_status

  if (!duty) return <span className="font-mono text-[11px] text-ink-faint">No profile</span>

  const tone =
    duty.value === 'available'
      ? 'text-ok'
      : duty.value === 'offline' || duty.value === 'unavailable'
        ? 'text-ink-faint'
        : 'text-high'

  return <span className={`font-mono text-[11px] ${tone}`}>{duty.label}</span>
}
