import { useMemo, useState } from 'react'
import { DutyTag } from '../components/Badges'
import { useDispatch } from '../lib/dispatch'
import { coordinateLabel, relativeTime } from '../lib/format'
import { useTicker } from '../lib/useTicker'

const DUTY_FILTERS = [
  { value: 'all', label: 'All units' },
  { value: 'available', label: 'Available' },
  { value: 'deployed', label: 'Committed' },
  { value: 'offline', label: 'Offline' },
]

export default function RespondersPage() {
  const { responders, summary } = useDispatch()
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const now = useTicker(5000)

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()

    return responders.filter((responder) => {
      const duty = responder.duty_status?.value ?? 'offline'

      if (filter === 'available' && duty !== 'available') return false

      if (filter === 'deployed' && !['assigned', 'en_route', 'on_scene'].includes(duty)) return false

      if (filter === 'offline' && !['offline', 'unavailable'].includes(duty)) return false

      if (term !== '') {
        const haystack = [responder.name, responder.unit_code, responder.agency, responder.responder_type?.label]
          .join(' ')
          .toLowerCase()

        if (!haystack.includes(term)) return false
      }

      return true
    })
  }, [responders, filter, search])

  return (
    <div className="h-full overflow-y-auto px-4 py-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="font-mono text-[10px] text-ink-faint">
          {summary?.responders?.available ?? 0} available · {summary?.responders?.deployed ?? 0} committed ·{' '}
          {summary?.responders?.offline ?? 0} off duty
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Unit, name, agency"
            className="w-56 rounded-lg border border-line bg-surface px-2.5 py-2 text-[12.5px] outline-none placeholder:text-ink-faint focus:border-moderate"
          />

          <div className="flex gap-1">
            {DUTY_FILTERS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setFilter(option.value)}
                aria-pressed={filter === option.value}
                className={`rounded-full border px-2.5 py-1 font-mono text-[10px] transition-colors ${
                  filter === option.value
                    ? 'border-ink bg-ink text-white'
                    : 'border-line text-ink-soft hover:border-ink-faint'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-3 overflow-hidden rounded-xl border border-line bg-surface">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-line">
              {['Unit', 'Service', 'Duty', 'Last GPS fix', 'Open jobs', 'Coordinates'].map((heading) => (
                <th
                  key={heading}
                  className="px-3 py-2 font-mono text-[9px] font-medium tracking-[0.14em] text-ink-faint uppercase"
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-[13px] text-ink-soft">
                  No units match this filter.
                </td>
              </tr>
            ) : null}

            {visible.map((responder) => (
              <tr key={responder.id} className="border-b border-line last:border-b-0">
                <td className="px-3 py-2">
                  <p className="font-condensed text-[14px] font-semibold">{responder.unit_code}</p>
                  <p className="font-mono text-[10px] text-ink-faint">{responder.name}</p>
                </td>
                <td className="px-3 py-2">
                  <p className="font-mono text-[11px] text-ink-soft">{responder.responder_type?.label}</p>
                  <p className="font-mono text-[10px] text-ink-faint">{responder.agency ?? '—'}</p>
                </td>
                <td className="px-3 py-2">
                  <DutyTag responder={responder} />
                </td>
                <td className="px-3 py-2 font-mono text-[11px] text-ink-soft">
                  {responder.location?.last_ping_at
                    ? relativeTime(responder.location.last_ping_at, now)
                    : 'No fix yet'}
                </td>
                <td className="data px-3 py-2 text-[11px] text-ink-soft">
                  {responder.active_assignments_count ?? 0}
                </td>
                <td className="data px-3 py-2 text-[11px] text-ink-faint">
                  {responder.location
                    ? coordinateLabel(responder.location.latitude, responder.location.longitude)
                    : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-3 font-mono text-[10px] leading-relaxed text-ink-faint">
        Units report their position from the responder app. The board keeps the last known fix until the unit
        books off duty.
      </p>
    </div>
  )
}
