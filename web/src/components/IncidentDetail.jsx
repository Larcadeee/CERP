import { useEffect, useMemo, useState } from 'react'
import Icon from './Icons'
import AgeTimer from './AgeTimer'
import { StatusTag, severityStyles } from './Badges'
import { useDispatch } from '../lib/dispatch'
import { coordinateLabel, dateTimeLabel, relativeTime } from '../lib/format'
import { distanceKm, distanceLabel } from '../lib/geo'

const TRANSITIONS = {
  reported: [{ status: 'verified', label: 'Mark verified' }],
  verified: [{ status: 'dispatched', label: 'Mark dispatched' }],
  dispatched: [{ status: 'en_route', label: 'Mark en route' }],
  en_route: [{ status: 'on_scene', label: 'Mark on scene' }],
  on_scene: [{ status: 'resolved', label: 'Resolve incident', primary: true }],
  resolved: [],
  cancelled: [],
}

const ORDER = ['reported', 'verified', 'dispatched', 'en_route', 'on_scene', 'resolved']

function initials(name) {
  return (name ?? 'C')
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

export default function IncidentDetail({ incident, emptyHint }) {
  const { responders, assignResponder, changeIncidentStatus, cancelIncident, addNote, recallUnit } =
    useDispatch()

  const [responderId, setResponderId] = useState('')
  const [dispatchNotes, setDispatchNotes] = useState('')
  const [note, setNote] = useState('')
  const [pending, setPending] = useState(null)
  const [pendingNotes, setPendingNotes] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setResponderId('')
    setDispatchNotes('')
    setNote('')
    setPending(null)
    setPendingNotes('')
  }, [incident?.id])

  const availableUnits = useMemo(() => {
    if (!incident) return []

    return responders
      .filter((responder) => responder.is_active && responder.duty_status?.value === 'available')
      .map((responder) => ({
        ...responder,
        distance: responder.location ? distanceKm(incident.location, responder.location) : null,
      }))
      .sort((a, b) => (a.distance ?? Number.MAX_SAFE_INTEGER) - (b.distance ?? Number.MAX_SAFE_INTEGER))
  }, [responders, incident])

  if (!incident) {
    return (
      <div className="p-4">
        <div className="rounded-xl border border-dashed border-line p-4">
          <p className="label">Incident detail</p>
          <p className="mt-2 font-condensed text-[15px] font-semibold text-ink">Nothing selected</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
            {emptyHint ?? 'Pick an incident from the queue or the map to read the report and dispatch a unit.'}
          </p>
        </div>
      </div>
    )
  }

  const severity = severityStyles(incident.severity.value)
  const assignments = incident.assignments ?? []
  const openAssignments = assignments.filter((assignment) => assignment.status?.is_open)
  const terminal = incident.status?.is_terminal
  const transitions = TRANSITIONS[incident.status?.value] ?? []
  const events = incident.events ?? []
  const stepIndex = ORDER.indexOf(incident.status?.value)

  async function submitDispatch(event) {
    event.preventDefault()

    if (responderId === '') return

    setBusy(true)
    const result = await assignResponder(incident.id, Number(responderId), dispatchNotes.trim() || undefined)
    setBusy(false)

    if (result.ok) {
      setResponderId('')
      setDispatchNotes('')
    }
  }

  async function confirmTransition() {
    if (pending === null) return

    setBusy(true)
    const notes = pendingNotes.trim()
    const result =
      pending.status === 'cancelled'
        ? await cancelIncident(incident.id, notes || undefined)
        : await changeIncidentStatus(incident.id, pending.status, notes || undefined)
    setBusy(false)

    if (result.ok) {
      setPending(null)
      setPendingNotes('')
    }
  }

  async function submitNote(event) {
    event.preventDefault()

    if (note.trim().length < 2) return

    setBusy(true)
    const result = await addNote(incident.id, note.trim())
    setBusy(false)

    if (result.ok) setNote('')
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-paper">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        <section className="rounded-xl border border-line bg-surface p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="data text-[10.5px] text-ink-faint">{incident.reference}</span>
            <AgeTimer
              reportedAt={incident.reported_at}
              status={incident.status}
              targetMinutes={incident.severity.response_target_minutes}
            />
          </div>

          <h2 className="mt-1.5 font-condensed text-[17px] leading-[1.2] font-bold text-ink">
            {incident.title}
          </h2>

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className={`inline-flex items-center gap-1.5 font-mono text-[11px] ${severity.text}`}>
              <span aria-hidden="true" className={`inline-block size-2 rounded-[2px] ${severity.bar}`} />
              {incident.severity.label}
            </span>
            <span className="font-mono text-[11px] text-ink-soft">{incident.type.label}</span>
            <StatusTag status={incident.status} />
          </div>

          <div className="mt-3 flex gap-1" aria-hidden="true">
            {ORDER.map((step, index) => (
              <span
                key={step}
                className={`h-1 flex-1 rounded-full ${
                  terminal ? 'bg-line-strong' : stepIndex >= index ? 'bg-ink' : 'bg-line'
                }`}
              />
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-line bg-surface p-3.5">
          <div className="flex items-start gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-paper font-mono text-[11px] font-semibold text-ink">
              {initials(incident.citizen?.name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-condensed text-[14px] font-semibold text-ink">
                {incident.citizen?.name ?? 'Citizen'}
              </p>
              <p className="truncate text-[11px] text-ink-faint">
                Reported {dateTimeLabel(incident.reported_at)}
              </p>
            </div>
            {incident.citizen?.phone ? (
              <a
                href={`tel:${incident.citizen.phone}`}
                className="flex items-center gap-1.5 rounded-lg border border-line px-2 py-1.5 font-mono text-[10px] text-ink-soft transition-colors hover:border-line-strong hover:text-ink"
              >
                <Icon name="phone" className="size-3" />
                Call
              </a>
            ) : null}
          </div>

          <div className="mt-3 space-y-2 border-t border-line pt-3">
            <Row icon="pin" label="Where">
              {[incident.address, incident.barangay].filter(Boolean).join(', ') || 'Not given'}
            </Row>
            <Row icon="signal" label="Fix">
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${incident.location?.latitude},${incident.location?.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="data text-[11px] underline decoration-line underline-offset-2 hover:text-moderate"
              >
                {coordinateLabel(incident.location?.latitude, incident.location?.longitude)}
              </a>
            </Row>
            <Row icon="clock" label="Units">
              {incident.responders_needed ?? 1} requested · {openAssignments.length} on it
            </Row>
          </div>
        </section>

        <section className="rounded-xl border border-line bg-surface p-3.5">
          <div className="flex items-baseline justify-between">
            <p className="label">Assigned units</p>
            <span className="data text-[10.5px] text-ink-faint">{openAssignments.length} open</span>
          </div>

          {openAssignments.length === 0 ? (
            <p className="mt-2 text-[12.5px] text-ink-soft">No unit on this incident yet.</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {openAssignments.map((assignment) => {
                const responder = assignment.responder
                const distance =
                  responder?.location && incident.location
                    ? distanceKm(incident.location, responder.location)
                    : null

                return (
                  <li
                    key={assignment.id}
                    className="flex items-center gap-2.5 rounded-lg border border-line bg-paper/50 px-2.5 py-2"
                  >
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-surface font-mono text-[10px] font-semibold text-ink">
                      {(responder?.unit_code ?? 'U').slice(-2)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-condensed text-[12.5px] font-semibold text-ink">
                        {responder?.unit_code ?? 'Unit'} · {responder?.name}
                      </p>
                      <p className="font-mono text-[10px] text-ink-faint">
                        {assignment.status?.label} · {distanceLabel(distance)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => recallUnit(assignment.id)}
                      className="shrink-0 rounded-md border border-line px-2 py-1 font-mono text-[10px] text-ink-soft transition-colors hover:border-critical hover:text-critical"
                    >
                      Recall
                    </button>
                  </li>
                )
              })}
            </ul>
          )}

          {!terminal ? (
            <form onSubmit={submitDispatch} className="mt-3">
              {availableUnits.length === 0 ? (
                <p className="rounded-lg border-l-2 border-high bg-high/6 px-2.5 py-2 text-[11.5px] leading-snug text-ink-soft">
                  Every unit is committed. Recall one above or wait for a unit to book on.
                </p>
              ) : (
                <>
                  <label className="block">
                    <span className="label">Dispatch unit</span>
                    <select
                      value={responderId}
                      onChange={(event) => setResponderId(event.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-[12.5px] text-ink outline-none focus:border-moderate"
                    >
                      <option value="">Select an available unit…</option>
                      {availableUnits.map((unit) => (
                        <option key={unit.id} value={unit.id}>
                          {unit.unit_code} · {unit.responder_type?.label} · {distanceLabel(unit.distance)}
                        </option>
                      ))}
                    </select>
                  </label>

                  <input
                    value={dispatchNotes}
                    onChange={(event) => setDispatchNotes(event.target.value)}
                    placeholder="Instructions for the unit (optional)"
                    className="mt-2 w-full rounded-lg border border-line px-2.5 py-2 text-[12.5px] outline-none placeholder:text-ink-faint focus:border-moderate"
                  />

                  <button
                    type="submit"
                    disabled={busy || responderId === ''}
                    className="mt-2 w-full rounded-lg bg-ink px-3 py-2 font-condensed text-[13px] font-semibold text-white transition-colors hover:bg-ink/90 disabled:opacity-50"
                  >
                    {busy ? 'Dispatching…' : 'Dispatch unit'}
                  </button>
                </>
              )}
            </form>
          ) : null}
        </section>

        {transitions.length > 0 || !terminal ? (
          <section className="rounded-xl border border-line bg-surface p-3.5">
            <p className="label">Update status</p>

            {pending === null ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {transitions.map((transition) => (
                  <button
                    key={transition.status}
                    type="button"
                    onClick={() => setPending(transition)}
                    className={`rounded-lg border px-2.5 py-1.5 font-mono text-[10.5px] transition-colors ${
                      transition.primary
                        ? 'border-ok bg-ok text-white hover:bg-ok/90'
                        : 'border-line text-ink-soft hover:border-line-strong hover:text-ink'
                    }`}
                  >
                    {transition.label}
                  </button>
                ))}

                {!terminal ? (
                  <button
                    type="button"
                    onClick={() => setPending({ status: 'cancelled', label: 'Cancel incident' })}
                    className="rounded-lg border border-line px-2.5 py-1.5 font-mono text-[10.5px] text-ink-soft transition-colors hover:border-critical hover:text-critical"
                  >
                    Cancel incident
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="mt-2 rounded-lg border border-line bg-paper p-2.5">
                <p className="font-condensed text-[13px] font-semibold text-ink">{pending.label}</p>
                <textarea
                  value={pendingNotes}
                  onChange={(event) => setPendingNotes(event.target.value)}
                  rows={2}
                  placeholder="What happened? (optional, saved to the log)"
                  className="mt-1.5 w-full resize-none rounded-lg border border-line bg-surface px-2.5 py-2 text-[12.5px] outline-none placeholder:text-ink-faint focus:border-moderate"
                />
                <div className="mt-2 flex gap-1.5">
                  <button
                    type="button"
                    onClick={confirmTransition}
                    disabled={busy}
                    className="rounded-lg bg-ink px-3 py-1.5 font-condensed text-[12px] font-semibold text-white disabled:opacity-50"
                  >
                    {busy ? 'Saving…' : 'Confirm'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPending(null)
                      setPendingNotes('')
                    }}
                    className="rounded-lg border border-line px-3 py-1.5 font-mono text-[10px] text-ink-soft"
                  >
                    Back
                  </button>
                </div>
              </div>
            )}
          </section>
        ) : null}

        <section className="rounded-xl border border-line bg-surface p-3.5">
          <div className="flex items-baseline justify-between">
            <p className="label">Activity</p>
            <span className="data text-[10.5px] text-ink-faint">{events.length} entries</span>
          </div>

          <ol className="mt-2.5 space-y-3">
            {events.map((event) => (
              <li key={event.id} className="relative flex gap-2.5 pl-4">
                <span className="absolute top-1 left-0 size-1.5 rounded-full bg-line-strong" aria-hidden="true" />
                <span className="absolute top-3 bottom-[-0.75rem] left-[2.5px] w-px bg-line" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-[12px] leading-snug text-ink">{event.message}</p>
                  <p className="mt-0.5 font-mono text-[10px] text-ink-faint">
                    {event.actor?.name ?? 'System'} · {relativeTime(event.created_at)}
                  </p>
                </div>
              </li>
            ))}
            {events.length === 0 ? <li className="text-[12px] text-ink-soft">No activity yet.</li> : null}
          </ol>

          <form onSubmit={submitNote} className="mt-3 border-t border-line pt-3">
            <label className="block">
              <span className="label">Add a note</span>
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                rows={2}
                placeholder="Call from the barangay, access details, anything the next dispatcher needs."
                className="mt-1.5 w-full resize-none rounded-lg border border-line px-2.5 py-2 text-[12.5px] outline-none placeholder:text-ink-faint focus:border-moderate"
              />
            </label>
            <button
              type="submit"
              disabled={busy || note.trim().length < 2}
              className="mt-1.5 rounded-lg border border-line px-3 py-1.5 font-mono text-[10px] text-ink-soft transition-colors hover:border-ink hover:text-ink disabled:opacity-40"
            >
              Save note
            </button>
          </form>
        </section>
      </div>
    </div>
  )
}

function Row({ icon, label, children }) {
  return (
    <div className="flex items-start gap-2">
      <Icon name={icon} className="mt-0.5 size-3.5 shrink-0 text-ink-faint" />
      <div className="min-w-0">
        <p className="font-mono text-[9px] tracking-[0.12em] text-ink-faint uppercase">{label}</p>
        <div className="mt-0.5 text-[12px] leading-snug break-words text-ink">{children}</div>
      </div>
    </div>
  )
}
