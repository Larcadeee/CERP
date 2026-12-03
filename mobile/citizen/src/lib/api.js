import AsyncStorage from '@react-native-async-storage/async-storage'

/**
 * The API address is configuration, not code: it can be set at build time with
 * EXPO_PUBLIC_API_URL and changed at runtime from the Account screen (needed on
 * a physical phone pointed at a backend running on your laptop).
 */
const DEFAULT_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1'
const TOKEN_KEY = '@dispatch.citizen.token'
const BASE_URL_KEY = '@dispatch.citizen.baseUrl'

let baseUrl = DEFAULT_BASE_URL.replace(/\/+$/, '')

export class ApiError extends Error {
  constructor(message, status, errors = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

export async function loadSettings() {
  const [storedBaseUrl, storedToken] = await Promise.all([
    AsyncStorage.getItem(BASE_URL_KEY),
    AsyncStorage.getItem(TOKEN_KEY),
  ])

  if (storedBaseUrl) baseUrl = storedBaseUrl

  return { baseUrl, token: storedToken }
}

export function getBaseUrl() {
  return baseUrl
}

export async function setBaseUrl(next) {
  baseUrl = String(next).trim().replace(/\/+$/, '')
  await AsyncStorage.setItem(BASE_URL_KEY, baseUrl)

  return baseUrl
}

export async function getToken() {
  return AsyncStorage.getItem(TOKEN_KEY)
}

export async function setToken(token) {
  if (token) {
    await AsyncStorage.setItem(TOKEN_KEY, token)
  } else {
    await AsyncStorage.removeItem(TOKEN_KEY)
  }
}

function query(params) {
  const parts = Object.entries(params ?? {})
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)

  return parts.length === 0 ? '' : `?${parts.join('&')}`
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { Accept: 'application/json' }

  if (body !== undefined) headers['Content-Type'] = 'application/json'

  if (auth) {
    const token = await getToken()
    if (token) headers.Authorization = `Bearer ${token}`
  }

  let response

  try {
    response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(
      `Cannot reach the dispatch server at ${baseUrl}. Check the server address in Account.`,
      0
    )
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
    if (response.status === 401 && auth) await setToken(null)

    throw new ApiError(payload.message ?? 'The request could not be completed.', response.status, payload.errors)
  }

  return payload
}

export const api = {
  meta: () => request('/meta', { auth: false }),
  login: (credentials) => request('/auth/login', { method: 'POST', body: credentials, auth: false }),
  register: (body) => request('/auth/register', { method: 'POST', body, auth: false }),
  me: () => request('/auth/me'),
  logout: () => request('/auth/logout', { method: 'POST' }),
  updateProfile: (body) => request('/auth/profile', { method: 'PUT', body }),

  myIncidents: (params) => request(`/incidents/mine${query(params)}`),
  incident: (id) => request(`/incidents/${id}`),
  report: (body) => request('/incidents', { method: 'POST', body }),
  cancelIncident: (id, reason) => request(`/incidents/${id}/cancel`, { method: 'POST', body: { reason } }),

  notifications: (params) => request(`/notifications${query(params)}`),
  markAllRead: () => request('/notifications/read-all', { method: 'POST' }),
  markRead: (id) => request(`/notifications/${id}/read`, { method: 'POST' }),
}
