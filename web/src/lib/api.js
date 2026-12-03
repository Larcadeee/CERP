const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api/v1').replace(/\/+$/, '')
const TOKEN_KEY = 'dispatch.command.token'

export class ApiError extends Error {
  constructor(message, status, errors = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

export function getToken() {
  try {
    return window.localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token)
    } else {
      window.localStorage.removeItem(TOKEN_KEY)
    }
  } catch {
    /* private mode: keep the token in memory only */
  }
}

function query(params) {
  const search = new URLSearchParams()

  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    search.set(key, String(value))
  })

  const result = search.toString()

  return result === '' ? '' : `?${result}`
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { Accept: 'application/json' }

  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const token = getToken()

  if (auth && token) headers.Authorization = `Bearer ${token}`

  let response

  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError('Cannot reach the dispatch server. Is the Laravel API running?', 0)
  }

  const text = await response.text()
  let payload = {}

  if (text !== '') {
    try {
      payload = JSON.parse(text)
    } catch {
      payload = {}
    }
  }

  if (!response.ok || payload.success === false) {
    if (response.status === 401 && auth) setToken(null)

    throw new ApiError(payload.message ?? 'The request could not be completed.', response.status, payload.errors)
  }

  return payload
}

export const api = {
  meta: () => request('/meta', { auth: false }),
  login: (credentials) => request('/auth/login', { method: 'POST', body: credentials, auth: false }),
  me: () => request('/auth/me'),
  logout: () => request('/auth/logout', { method: 'POST' }),

  summary: () => request('/dashboard/summary'),

  incidents: (params) => request(`/incidents${query(params)}`),
  incident: (id) => request(`/incidents/${id}`),
  updateIncidentStatus: (id, body) => request(`/incidents/${id}/status`, { method: 'PATCH', body }),
  addIncidentNote: (id, note) => request(`/incidents/${id}/notes`, { method: 'POST', body: { note } }),
  cancelIncident: (id, reason) => request(`/incidents/${id}/cancel`, { method: 'POST', body: { reason } }),

  assign: (incidentId, body) => request(`/incidents/${incidentId}/assign`, { method: 'POST', body }),
  cancelAssignment: (assignmentId, reason) =>
    request(`/assignments/${assignmentId}/cancel`, { method: 'POST', body: { reason } }),

  responders: (params) => request(`/responders${query(params)}`),
  responder: (id) => request(`/responders/${id}`),

  activity: (params) => request(`/activity${query(params)}`),
  reportOverview: (params) => request(`/reports/overview${query(params)}`),
  trends: (params) => request(`/reports/trends${query(params)}`),
}

export { BASE_URL }
