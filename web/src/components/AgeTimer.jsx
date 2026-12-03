import { clockFromSeconds, secondsSince } from '../lib/format'
import { useTicker } from '../lib/useTicker'

/**
 * Live elapsed time since the report. Turns red the moment the incident slips
 * past the response target for its severity — the loudest thing on the board.
 */
export default function AgeTimer({ reportedAt, status, targetMinutes, className = '' }) {
  const now = useTicker(1000)
  const seconds = secondsSince(reportedAt, now) ?? 0
  const active = status?.is_active ?? true
  const late = active && targetMinutes ? seconds > targetMinutes * 60 : false

  return (
    <span
      className={`data text-xs tabular-nums ${late ? 'text-critical' : active ? 'text-ink-soft' : 'text-ink-faint'} ${className}`}
      title={
        targetMinutes
          ? `Target ${targetMinutes} min · elapsed ${Math.floor(seconds / 60)} min`
          : `Elapsed ${Math.floor(seconds / 60)} min`
      }
    >
      {clockFromSeconds(seconds)}
      {late ? <span className="ml-1.5 text-[10px] font-semibold tracking-wide">late</span> : null}
    </span>
  )
}
