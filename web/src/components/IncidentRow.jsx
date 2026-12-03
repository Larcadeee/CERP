import { StatusTag, severityStyles } from './Badges'
import AgeTimer from './AgeTimer'

export default function IncidentRow({ incident, active, onSelect }) {
  const severity = severityStyles(incident.severity.value)
  const units = incident.open_assignments_count ?? 0

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={active ? 'true' : undefined}
      className={`relative block w-full overflow-hidden rounded-xl border bg-surface py-2.5 pr-3 pl-3.5 text-left transition-colors ${
        active
          ? 'border-ink/25 bg-paper/60'
          : 'border-line hover:border-line-strong hover:bg-paper/40'
      }`}
    >
      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-[3px] ${severity.bar}`} />

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="data text-[10px] text-ink-faint">{incident.reference}</span>
          <p className="mt-0.5 line-clamp-2 font-condensed text-[14px] leading-[1.25] font-semibold text-ink">
            {incident.title}
          </p>
        </div>

        <AgeTimer
          reportedAt={incident.reported_at}
          status={incident.status}
          targetMinutes={incident.severity.response_target_minutes}
          className="mt-0.5 shrink-0"
        />
      </div>

      <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 font-mono text-[10px] text-ink-faint">
        <span>{incident.type.label}</span>
        <span aria-hidden="true">·</span>
        <span className="truncate">{incident.barangay || incident.address || 'Pinned location'}</span>
      </div>

      <div className="mt-2 flex items-center justify-between">
        <StatusTag status={incident.status} />

        <span
          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ${
            units > 0 ? 'bg-ok/10 text-ok' : 'bg-critical/8 text-critical'
          }`}
        >
          {units > 0 ? `${units} ${units === 1 ? 'unit' : 'units'}` : 'No unit'}
        </span>
      </div>
    </button>
  )
}
