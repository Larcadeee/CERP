import { useEffect, useState } from 'react'
import { SeverityDot, StatusTag } from '../components/Badges'
import IncidentDetail from '../components/IncidentDetail'
import { api } from '../lib/api'
import { useDispatch } from '../lib/dispatch'
import { dateTimeLabel } from '../lib/format'

const PAGE_SIZE = 20

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Open only' },
  { value: 'reported', label: 'Reported' },
  { value: 'verified', label: 'Verified' },
  { value: 'dispatched', label: 'Dispatched' },
  { value: 'en_route', label: 'En route' },
  { value: 'on_scene', label: 'On scene' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'cancelled', label: 'Cancelled' },
]

const SEVERITY_OPTIONS = [
  { value: '', label: 'Any severity' },
  { value: 'critical', label: 'Critical' },
  { value: 'high', label: 'High' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'low', label: 'Low' },
]

export default function IncidentsPage() {
  const { selectedId, selectedIncident, select } = useDispatch()

  const [status, setStatus] = useState('')
  const [severity, setSeverity] = useState('')
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [meta, setMeta] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const id = window.setTimeout(() => {
      setTerm(search.trim())
      setPage(1)
    }, 320)

    return () => window.clearTimeout(id)
  }, [search])

  useEffect(() => {
    let cancelled = false

    setLoading(true)

    api
      .incidents({
        status: status === '' ? undefined : status,
        severity: severity === '' ? undefined : severity,
        search: term === '' ? undefined : term,
        page,
        per_page: PAGE_SIZE,
        sort: 'newest',
      })
      .then((payload) => {
        if (cancelled) return
        setRows(payload.data)
        setMeta(payload.meta)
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
  }, [status, severity, term, page])

  return (
    <div className="flex h-full min-h-0 flex-col-reverse xl:flex-row">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-[10rem] flex-1">
            <span className="label">Search</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Reference, description, street"
              className="mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-[12.5px] outline-none placeholder:text-ink-faint focus:border-moderate"
            />
          </label>

          <label>
            <span className="label">Status</span>
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
              className="mt-1 rounded-lg border border-line bg-surface px-2.5 py-2 text-[12.5px] outline-none focus:border-moderate"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="label">Severity</span>
            <select
              value={severity}
              onChange={(event) => {
                setSeverity(event.target.value)
                setPage(1)
              }}
              className="mt-1 rounded-lg border border-line bg-surface px-2.5 py-2 text-[12.5px] outline-none focus:border-moderate"
            >
              {SEVERITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {error ? (
          <p className="mt-3 border-l-2 border-critical bg-critical/6 px-3 py-2 text-[13px] text-critical">
            {error}
          </p>
        ) : null}

        <div className="mt-3 overflow-hidden rounded-xl border border-line bg-surface">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-line">
                {['Reference', 'Incident', 'Severity', 'Status', 'Reported', 'Units'].map((heading) => (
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
              {loading && rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-6 font-mono text-[11px] text-ink-faint">
                    Loading the log…
                  </td>
                </tr>
              ) : null}

              {!loading && rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-[13px] text-ink-soft">
                    No incidents match these filters.
                  </td>
                </tr>
              ) : null}

              {rows.map((incident) => (
                <tr
                  key={incident.id}
                  onClick={() => select(incident.id)}
                  className={`cursor-pointer border-b border-line last:border-b-0 ${
                    incident.id === selectedId ? 'bg-paper' : 'hover:bg-paper/60'
                  }`}
                >
                  <td className="data px-3 py-2 text-[11px] whitespace-nowrap text-ink-faint">
                    {incident.reference}
                  </td>
                  <td className="max-w-[22rem] px-3 py-2">
                    <p className="truncate font-condensed text-[14px] font-semibold">{incident.title}</p>
                    <p className="truncate font-mono text-[10px] text-ink-faint">
                      {incident.type.label} · {incident.barangay || incident.address || 'Pinned location'}
                    </p>
                  </td>
                  <td className="px-3 py-2">
                    <span className="flex items-center gap-1.5 font-mono text-[11px] text-ink-soft">
                      <SeverityDot severity={incident.severity.value} />
                      {incident.severity.label}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <StatusTag status={incident.status} />
                  </td>
                  <td className="data px-3 py-2 text-[11px] whitespace-nowrap text-ink-soft">
                    {dateTimeLabel(incident.reported_at)}
                  </td>
                  <td className="data px-3 py-2 text-[11px] text-ink-soft">
                    {incident.open_assignments_count ?? 0}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-3 flex items-center justify-between">
          <span className="font-mono text-[10px] text-ink-faint">
            {meta ? `${meta.total} incidents · page ${meta.current_page} of ${meta.last_page}` : '—'}
          </span>

          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={!meta || meta.current_page <= 1}
              className="rounded-lg border border-line px-2.5 py-1.5 font-mono text-[10px] text-ink-soft disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((current) => current + 1)}
              disabled={!meta || meta.current_page >= meta.last_page}
              className="rounded-lg border border-line px-2.5 py-1.5 font-mono text-[10px] text-ink-soft disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <div className="max-h-[60vh] min-h-0 shrink-0 overflow-hidden border-t border-line bg-paper xl:max-h-none xl:w-[25rem] xl:border-t-0 xl:border-l">
        <IncidentDetail
          incident={selectedIncident}
          emptyHint="Choose any incident in the log to read the report, its dispatch trail and the notes left by other dispatchers."
        />
      </div>
    </div>
  )
}
