import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { durationLabel } from '../lib/format'

const RANGES = [
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last quarter' },
]

const SEVERITY_FILL = {
  critical: 'bg-critical',
  high: 'bg-high',
  moderate: 'bg-moderate',
  low: 'bg-low',
}

export default function ReportsPage() {
  const [range, setRange] = useState(7)
  const [overview, setOverview] = useState(null)
  const [series, setSeries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false

    setLoading(true)

    const from = new Date()
    from.setDate(from.getDate() - (range - 1))

    Promise.all([
      api.reportOverview({ from: from.toISOString().slice(0, 10) }),
      api.trends({ days: range }),
    ])
      .then(([overviewPayload, trendsPayload]) => {
        if (cancelled) return
        setOverview(overviewPayload.data)
        setSeries(trendsPayload.data)
        setError(null)
      })
      .catch((exception) => {
        if (!cancelled) setError(exception.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [range])

  const totals = overview?.totals
  const response = overview?.response
  const typeRows = overview?.by_type ?? []
  const severityRows = overview?.by_severity ?? []
  const severityTotal = severityRows.reduce((sum, row) => sum + row.count, 0) || 1

  return (
    <div className="h-full overflow-y-auto px-4 py-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="font-mono text-[10px] text-ink-faint">
          {overview
            ? `${new Date(overview.range.from).toLocaleDateString()} – ${new Date(overview.range.to).toLocaleDateString()} · ${totals?.reported ?? 0} reports`
            : 'Building the report…'}
        </p>

        <div className="flex gap-1">
          {RANGES.map((option) => (
            <button
              key={option.days}
              type="button"
              onClick={() => setRange(option.days)}
              aria-pressed={range === option.days}
              className={`rounded-full border px-2.5 py-1.5 font-mono text-[10px] transition-colors ${
                range === option.days
                  ? 'border-ink bg-ink text-white'
                  : 'border-line text-ink-soft hover:border-ink-faint'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <p className="mt-3 border-l-2 border-critical bg-critical/6 px-3 py-2 text-[13px] text-critical">{error}</p>
      ) : null}

      <div className="mt-4 grid grid-cols-2 divide-line overflow-hidden rounded-xl border border-line bg-surface sm:grid-cols-3 xl:grid-cols-5 xl:divide-x">
        <Kpi label="Reported" value={totals?.reported ?? '—'} />
        <Kpi label="Resolved" value={totals?.resolved ?? '—'} />
        <Kpi
          label="Avg first response"
          value={response?.avg_first_response_minutes != null ? durationLabel(response.avg_first_response_minutes) : '—'}
        />
        <Kpi
          label="Avg resolution"
          value={response?.avg_resolution_minutes != null ? durationLabel(response.avg_resolution_minutes) : '—'}
        />
        <Kpi
          label="Inside target"
          value={response?.within_target_rate != null ? `${response.within_target_rate}%` : '—'}
          tone={response?.within_target_rate != null && response.within_target_rate < 70 ? 'text-critical' : 'text-ok'}
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <section className="rounded-xl border border-line bg-surface xl:col-span-2">
          <header className="flex items-center justify-between border-b border-line px-3 py-2">
            <h3 className="font-condensed text-[13px] font-semibold">Daily volume</h3>
            <div className="flex items-center gap-3 font-mono text-[10px] text-ink-soft">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 bg-ink" aria-hidden="true" /> reported
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 bg-ok" aria-hidden="true" /> resolved
              </span>
            </div>
          </header>
          <div className="px-3 py-3">
            {loading && series.length === 0 ? (
              <p className="font-mono text-[11px] text-ink-faint">Loading series…</p>
            ) : (
              <TrendChart series={series} />
            )}
          </div>
        </section>

        <section className="rounded-xl border border-line bg-surface">
          <header className="border-b border-line px-3 py-2">
            <h3 className="font-condensed text-[13px] font-semibold">Severity mix</h3>
          </header>
          <div className="px-3 py-3">
            <div className="flex h-3 w-full overflow-hidden border border-line">
              {severityRows.map((row) =>
                row.count === 0 ? null : (
                  <div
                    key={row.value}
                    className={SEVERITY_FILL[row.value] ?? 'bg-low'}
                    style={{ width: `${(row.count / severityTotal) * 100}%` }}
                    title={`${row.label}: ${row.count}`}
                  />
                )
              )}
            </div>

            <ul className="mt-3 space-y-1.5">
              {severityRows.map((row) => (
                <li key={row.value} className="flex items-center gap-2">
                  <span className={`inline-block size-2 ${SEVERITY_FILL[row.value] ?? 'bg-low'}`} aria-hidden="true" />
                  <span className="flex-1 text-[12px] text-ink">{row.label}</span>
                  <span className="data text-[11px] text-ink-soft">{row.count}</span>
                </li>
              ))}
            </ul>

            <div className="mt-4 border-t border-line pt-3">
              <p className="label">Dispatch</p>
              <dl className="mt-2 space-y-1.5">
                <Row label="Assignments created" value={overview?.assignments?.created ?? '—'} />
                <Row label="Completed" value={overview?.assignments?.completed ?? '—'} />
                <Row label="Declined" value={overview?.assignments?.declined ?? '—'} />
                <Row label="Still open" value={totals?.still_open ?? '—'} />
              </dl>
            </div>
          </div>
        </section>
      </div>

      <section className="mt-4 rounded-xl border border-line bg-surface">
        <header className="border-b border-line px-3 py-2">
          <h3 className="font-condensed text-[13px] font-semibold">Reports by kind</h3>
        </header>
        <div className="px-3 py-3">
          <TypeBars rows={typeRows} />
        </div>
      </section>

      <p className="mt-3 font-mono text-[10px] leading-relaxed text-ink-faint">
        First response is measured from the report reaching the desk to the first unit acknowledgement.
        “Inside target” compares that against the response target set for each severity.
      </p>
    </div>
  )
}

function Kpi({ label, value, tone = 'text-ink' }) {
  return (
    <div className="px-3 py-3">
      <p className="font-mono text-[9px] tracking-[0.14em] text-ink-faint uppercase">{label}</p>
      <p className={`data mt-1 text-lg ${tone}`}>{value}</p>
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-[12px] text-ink-soft">{label}</dt>
      <dd className="data text-[11px] text-ink">{value}</dd>
    </div>
  )
}

function TypeBars({ rows }) {
  const max = Math.max(1, ...rows.map((row) => row.count))

  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li key={row.value} className="flex items-center gap-3">
          <span className="w-40 shrink-0 truncate text-[12px] text-ink">{row.label}</span>
          <span className="h-3 flex-1 bg-paper">
            <span
              className="block h-full bg-moderate"
              style={{ width: `${(row.count / max) * 100}%` }}
              aria-hidden="true"
            />
          </span>
          <span className="data w-8 shrink-0 text-right text-[11px] text-ink-soft">{row.count}</span>
        </li>
      ))}
    </ul>
  )
}

function TrendChart({ series }) {
  if (series.length === 0) {
    return <p className="font-mono text-[11px] text-ink-faint">No reports in this window.</p>
  }

  const width = 760
  const height = 200
  const pad = { top: 14, right: 8, bottom: 22, left: 28 }
  const innerWidth = width - pad.left - pad.right
  const innerHeight = height - pad.top - pad.bottom
  const max = Math.max(1, ...series.map((point) => Math.max(point.reported, point.resolved)))

  const x = (index) =>
    pad.left + (series.length === 1 ? innerWidth / 2 : (index * innerWidth) / (series.length - 1))
  const y = (value) => pad.top + innerHeight - (value / max) * innerHeight

  const line = (key) =>
    series.map((point, index) => `${index === 0 ? 'M' : 'L'} ${x(index).toFixed(1)} ${y(point[key]).toFixed(1)}`).join(' ')

  const area = (key) =>
    `${line(key)} L ${x(series.length - 1).toFixed(1)} ${(pad.top + innerHeight).toFixed(1)} L ${x(0).toFixed(1)} ${(
      pad.top + innerHeight
    ).toFixed(1)} Z`

  const ticks = [0, 0.5, 1].map((ratio) => Math.round(max * ratio))

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="Incidents reported and resolved per day">
      {ticks.map((tick) => (
        <g key={tick}>
          <line
            x1={pad.left}
            x2={width - pad.right}
            y1={y(tick)}
            y2={y(tick)}
            stroke="#d5dce0"
            strokeWidth="1"
            strokeDasharray={tick === 0 ? undefined : '2 3'}
          />
          <text x={pad.left - 6} y={y(tick) + 3} textAnchor="end" fontSize="9" fill="#7d8b95" fontFamily="IBM Plex Mono, monospace">
            {tick}
          </text>
        </g>
      ))}

      <path d={area('reported')} fill="#14202b" opacity="0.07" />
      <path d={line('reported')} fill="none" stroke="#14202b" strokeWidth="1.8" strokeLinejoin="round" />
      <path d={line('resolved')} fill="none" stroke="#1f6f52" strokeWidth="1.6" strokeDasharray="4 3" strokeLinejoin="round" />

      {series.map((point, index) =>
        index % Math.ceil(series.length / 7) === 0 ? (
          <text
            key={point.date}
            x={x(index)}
            y={height - 6}
            textAnchor="middle"
            fontSize="9"
            fill="#7d8b95"
            fontFamily="IBM Plex Mono, monospace"
          >
            {point.date.slice(5)}
          </text>
        ) : null
      )}
    </svg>
  )
}
