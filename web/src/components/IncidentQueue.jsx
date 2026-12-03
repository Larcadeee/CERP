import { useEffect, useMemo, useState } from 'react'
import Icon from './Icons'
import IncidentRow from './IncidentRow'
import { useDispatch } from '../lib/dispatch'
import { clockTime } from '../lib/format'

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'critical', label: 'Critical' },
  { value: 'unassigned', label: 'No unit' },
  { value: 'late', label: 'Late' },
]

export default function IncidentQueue() {
  const { incidents, selectedId, select, loadState, feed } = useDispatch()
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')

  useEffect(() => {
    const id = window.setTimeout(() => setTerm(search.trim().toLowerCase()), 220)

    return () => window.clearTimeout(id)
  }, [search])

  const visible = useMemo(
    () =>
      incidents.filter((incident) => {
        if (filter === 'critical' && incident.severity.value !== 'critical') return false
        if (filter === 'unassigned' && (incident.open_assignments_count ?? 0) > 0) return false
        if (filter === 'late' && !incident.is_overdue) return false

        if (term !== '') {
          const haystack = [
            incident.reference,
            incident.title,
            incident.type.label,
            incident.barangay ?? '',
            incident.address ?? '',
          ]
            .join(' ')
            .toLowerCase()

          if (!haystack.includes(term)) return false
        }

        return true
      }),
    [incidents, filter, term]
  )

  return (
    <section className="flex h-full min-h-0 flex-col border-line bg-surface md:border-r">
      <header className="border-b border-line px-4 py-3.5">
        <div className="flex items-baseline justify-between">
          <h2 className="font-condensed text-[15px] font-bold tracking-tight text-ink">Queue</h2>
          <span className="rounded-full bg-paper px-2 py-0.5 font-mono text-[10px] text-ink-soft">
            {visible.length} open
          </span>
        </div>

        <div className="relative mt-2.5">
          <Icon
            name="search"
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-faint"
          />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Reference, street, type"
            aria-label="Search the queue"
            className="w-full rounded-lg border border-line bg-paper/60 py-2 pr-2.5 pl-8 text-[12.5px] text-ink outline-none placeholder:text-ink-faint focus:border-moderate focus:bg-surface"
          />
        </div>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {FILTERS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setFilter(option.value)}
              aria-pressed={filter === option.value}
              className={`rounded-full border px-2.5 py-1 font-mono text-[10px] transition-colors ${
                filter === option.value
                  ? 'border-ink bg-ink text-white'
                  : 'border-line text-ink-soft hover:border-line-strong hover:text-ink'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </header>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3">
        {loadState === 'loading' ? (
          <p className="px-1 py-2 font-mono text-[11px] text-ink-faint">Loading the queue…</p>
        ) : null}

        {loadState !== 'loading' && visible.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line px-4 py-6">
            <p className="font-condensed text-[14px] font-semibold text-ink">Nothing open</p>
            <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
              Reports submitted in the citizen app appear here the moment they are sent.
            </p>
          </div>
        ) : null}

        {visible.map((incident) => (
          <IncidentRow
            key={incident.id}
            incident={incident}
            active={incident.id === selectedId}
            onSelect={() => select(incident.id)}
          />
        ))}
      </div>

      <div className="border-t border-line px-4 py-2.5">
        <p className="label">Desk activity</p>
        <ul className="mt-1.5 space-y-1">
          {feed.slice(0, 3).map((event) => (
            <li key={event.id} className="flex gap-2 font-mono text-[10px] leading-4 text-ink-soft">
              <span className="shrink-0 text-ink-faint">
                {event.created_at ? clockTime(new Date(event.created_at)) : '--:--'}
              </span>
              <span className="truncate" title={event.message}>
                {event.incident?.reference ? `${event.incident.reference} · ` : ''}
                {event.message}
              </span>
            </li>
          ))}
          {feed.length === 0 ? (
            <li className="font-mono text-[10px] text-ink-faint">Quiet right now.</li>
          ) : null}
        </ul>
      </div>
    </section>
  )
}
