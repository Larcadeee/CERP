import Echo from 'laravel-echo'
import Pusher from 'pusher-js'
import { getToken } from './api'

/**
 * Laravel Reverb / Pusher-compatible websocket client.
 * Returns null when no app key is configured, which leaves the dashboard on
 * its polling fallback — the board still works, just less instantly.
 */
export function createEcho() {
  const key = import.meta.env.VITE_REVERB_APP_KEY

  if (!key) return null

  window.Pusher = Pusher

  const scheme = import.meta.env.VITE_REVERB_SCHEME ?? 'http'
  const port = Number(import.meta.env.VITE_REVERB_PORT ?? 8080)

  return new Echo({
    broadcaster: 'reverb',
    key,
    wsHost: import.meta.env.VITE_REVERB_HOST ?? window.location.hostname,
    wsPort: port,
    wssPort: port,
    forceTLS: scheme === 'https',
    enabledTransports: ['ws', 'wss'],
    authEndpoint:
      import.meta.env.VITE_REVERB_AUTH_ENDPOINT ?? 'http://localhost:8000/api/v1/broadcasting/auth',
    auth: {
      headers: {
        Authorization: `Bearer ${getToken() ?? ''}`,
        Accept: 'application/json',
      },
    },
  })
}
