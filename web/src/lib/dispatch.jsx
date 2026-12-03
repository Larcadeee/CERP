import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { api } from './api'
import { useAuth } from './auth'
import { createEcho } from './echo'

const DispatchContext = createContext(null)

/**
 * The live board: incident queue, units, counters, activity ticker and the
 * mutations a dispatcher can fire. Data arrives by WebSocket (Reverb) when it
 * is available and always by polling, so a socket outage never freezes the
 * board.
 */
export function DispatchProvider({ children }) {
  const { state } = useAuth()

  const [meta, setMeta] = useState(null)
  const [incidents, setIncidents] = useState([])
  const [responders, setResponders] = useState([])
  const [summary, setSummary] = useState(null)
  const [feed, setFeed] = useState([])
  const [detail, setDetail] = useState(null)
  const [detailError, setDetailError] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [loadState, setLoadState] = useState('loading')
  const [error, setError] = useState(null)
  const [lastSync, setLastSync] = useState(null)
  const [transport, setTransport] = useState('polling')
  const [notices, setNotices] = useState([])

  const busyRef = useRef(false)

  const notify = useCallback((message, tone = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`

    setNotices((current) => [...current.slice(-2), { id, message, tone }])
    window.setTimeout(() => {
      setNotices((current) => current.filter((notice) => notice.id !== id))
    }, 6000)
  }, [])

  const dismissNotice = useCallback((id) => {
    setNotices((current) => current.filter((notice) => notice.id !== id))
  }, [])

  const sync = useCallback(
    async ({ silent = true } = {}) => {
      if (busyRef.current) return

      busyRef.current = true

      try {
        const [incidentPage, responderPage, summaryPayload, activityPage] = await Promise.all([
          api.incidents({ status: 'active', per_page: 60, sort: 'priority' }),
          api.responders({ per_page: 100 }),
          api.summary(),
          api.activity({ per_page: 18 }),
        ])

        setIncidents(incidentPage.data)
        setResponders(responderPage.data)
        setSummary(summaryPayload.data)
        setFeed(activityPage.data)
        setLoadState('ready')
        setError(null)
        setLastSync(new Date())
      } catch (exception) {
        setLoadState('error')
        setError(exception.message)

        if (!silent) notify(exception.message, 'error')
      } finally {
        busyRef.current = false
      }
    },
    [notify]
  )

  useEffect(() => {
    if (state !== 'authenticated') return undefined

    let cancelled = false

    api
      .meta()
      .then((payload) => {
        if (!cancelled) setMeta(payload.data)
      })
      .catch(() => {})

    sync({ silent: false })

    return () => {
      cancelled = true
    }
  }, [state, sync])

  const pollMs = Math.max(3, meta?.poll_interval_seconds ?? 8) * 1000

  useEffect(() => {
    if (state !== 'authenticated') return undefined

    const timer = window.setInterval(() => sync({ silent: true }), pollMs)
    const onWake = () => {
      if (document.visibilityState === 'visible') sync({ silent: true })
    }

    document.addEventListener('visibilitychange', onWake)
    window.addEventListener('focus', onWake)

    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onWake)
      window.removeEventListener('focus', onWake)
    }
  }, [state, pollMs, sync])

  useEffect(() => {
    if (!selectedId) {
      setDetail(null)
      setDetailError(null)
      return undefined
    }

    let cancelled = false

    api
      .incident(selectedId)
      .then((payload) => {
        if (!cancelled) {
          setDetail(payload.data)
          setDetailError(null)
        }
      })
      .catch((exception) => {
        if (!cancelled) setDetailError(exception.message)
      })

    return () => {
      cancelled = true
    }
  }, [selectedId, lastSync])

  useEffect(() => {
    if (state !== 'authenticated') return undefined

    let echo = null
    let channel = null
    let connection = null

    try {
      echo = createEcho()

      if (echo === null) return undefined

      channel = echo.private('dispatch.ops')

      const refreshSoon = () => sync({ silent: true })

      channel.listen('.incident.reported', refreshSoon)
      channel.listen('.incident.updated', refreshSoon)
      channel.listen('.dispatch.assigned', refreshSoon)
      channel.listen('.dispatch.updated', refreshSoon)
      channel.listen('.responder.location', (payload) => {
        if (!payload?.responder?.id) return

        setResponders((current) =>
          current.map((responder) =>
            responder.id === payload.responder.id ? { ...responder, ...payload.responder } : responder
          )
        )
      })

      connection = echo.connector?.pusher?.connection

      connection?.bind('connected', () => setTransport('live'))
      connection?.bind('connecting', () => setTransport('polling'))
      connection?.bind('disconnected', () => setTransport('polling'))
      connection?.bind('unavailable', () => setTransport('polling'))
      connection?.bind('error', () => setTransport('polling'))
    } catch {
      setTransport('polling')
    }

    return () => {
      try {
        channel?.stopListening('.incident.reported')
        channel?.stopListening('.incident.updated')
        channel?.stopListening('.dispatch.assigned')
        channel?.stopListening('.dispatch.updated')
        channel?.stopListening('.responder.location')
        echo?.leave('dispatch.ops')
        echo?.disconnect()
      } catch {
        /* socket already gone */
      }
    }
  }, [state, sync])

  const run = useCallback(
    async (action, successMessage) => {
      try {
        const result = await action()

        await sync({ silent: true })

        if (successMessage) notify(successMessage, 'success')

        return { ok: true, data: result?.data ?? null }
      } catch (exception) {
        notify(exception.message, 'error')

        return { ok: false, data: null }
      }
    },
    [sync, notify]
  )

  const assignResponder = useCallback(
    (incidentId, responderId, notes) =>
      run(() => api.assign(incidentId, { responder_id: responderId, notes }), 'Unit dispatched.'),
    [run]
  )

  const changeIncidentStatus = useCallback(
    (incidentId, status, notes) =>
      run(
        () => api.updateIncidentStatus(incidentId, { status, notes }),
        `Incident marked ${status.replace(/_/g, ' ')}.`
      ),
    [run]
  )

  const addNote = useCallback(
    (incidentId, note) => run(() => api.addIncidentNote(incidentId, note), 'Note added to the log.'),
    [run]
  )

  const cancelIncident = useCallback(
    (incidentId, reason) => run(() => api.cancelIncident(incidentId, reason), 'Incident cancelled.'),
    [run]
  )

  const recallUnit = useCallback(
    (assignmentId) => run(() => api.cancelAssignment(assignmentId), 'Unit recalled.'),
    [run]
  )

  const selectedIncident =
    (detail && detail.id === selectedId ? detail : null) ??
    incidents.find((incident) => incident.id === selectedId) ??
    null

  const value = useMemo(
    () => ({
      meta,
      incidents,
      responders,
      summary,
      feed,
      selectedId,
      selectedIncident,
      detailError,
      loadState,
      error,
      lastSync,
      transport,
      notices,
      select: setSelectedId,
      clearSelection: () => setSelectedId(null),
      refresh: sync,
      notify,
      dismissNotice,
      assignResponder,
      changeIncidentStatus,
      addNote,
      cancelIncident,
      recallUnit,
    }),
    [
      meta,
      incidents,
      responders,
      summary,
      feed,
      selectedId,
      selectedIncident,
      detailError,
      loadState,
      error,
      lastSync,
      transport,
      notices,
      sync,
      notify,
      dismissNotice,
      assignResponder,
      changeIncidentStatus,
      addNote,
      cancelIncident,
      recallUnit,
    ]
  )

  return <DispatchContext.Provider value={value}>{children}</DispatchContext.Provider>
}

export function useDispatch() {
  const context = useContext(DispatchContext)

  if (context === null) {
    throw new Error('useDispatch must be used inside DispatchProvider')
  }

  return context
}
