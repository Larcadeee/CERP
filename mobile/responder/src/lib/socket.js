/**
 * Minimal Pusher-protocol WebSocket client for React Native (and Node).
 *
 * Laravel Reverb speaks the Pusher protocol, so a private channel needs exactly
 * three things: a connection, an authorisation POST to the API, and a subscribe
 * frame. Using the protocol directly avoids pulling a browser-oriented client
 * (and its native dependencies) into Expo Go.
 *
 * Nothing in here may throw: if the socket cannot connect or authorise, the
 * caller keeps polling.
 */
export function connectRealtime({
  appKey,
  host,
  port,
  secure = false,
  authEndpoint,
  getToken,
  channel,
  onEvent,
  onState,
  onNotice,
}) {
  const noop = { close() {}, isOpen: () => false }

  if (!appKey) {
    onState?.('offline')
    return noop
  }

  const scheme = secure ? 'wss' : 'ws'
  const url = `${scheme}://${host}:${port}/app/${appKey}?protocol=7&client=js&version=8.4.0&flash=false`

  let socket = null
  let closed = false
  let retryTimer = null
  let attempts = 0
  let subscribed = false

  const setState = (state) => {
    try {
      onState?.(state)
    } catch {
      /* listener errors must not break the socket */
    }
  }

  function scheduleRetry() {
    if (closed || retryTimer !== null) return

    attempts += 1
    const delay = Math.min(15000, 2000 * attempts)

    retryTimer = setTimeout(() => {
      retryTimer = null
      connect()
    }, delay)
  }

  async function subscribe(socketId) {
    try {
      const token = await getToken?.()
      const response = await fetch(authEndpoint, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Bearer ${token ?? ''}`,
        },
        body: `socket_id=${encodeURIComponent(socketId)}&channel_name=${encodeURIComponent(channel)}`,
      })

      const payload = await response.json()

      if (!response.ok || typeof payload?.auth !== 'string') {
        throw new Error(payload?.message ?? 'Channel authorisation failed')
      }

      socket?.send(
        JSON.stringify({
          event: 'pusher:subscribe',
          data: { auth: payload.auth, channel },
        })
      )
    } catch (error) {
      setState('offline')
      onNotice?.(error.message)
    }
  }

  function connect() {
    if (closed) return

    try {
      socket = new WebSocket(url)
    } catch {
      setState('offline')
      scheduleRetry()
      return
    }

    setState('connecting')

    socket.onmessage = (message) => {
      let payload = null

      try {
        payload = JSON.parse(typeof message.data === 'string' ? message.data : String(message.data))
      } catch {
        return
      }

      const { event } = payload

      if (typeof event !== 'string') return

      if (event === 'pusher:connection_established') {
        const data = typeof payload.data === 'string' ? JSON.parse(payload.data) : payload.data
        const socketId = data?.socket_id

        attempts = 0

        if (socketId) subscribe(socketId)

        return
      }

      if (event === 'pusher_internal:subscription_succeeded') {
        subscribed = true
        setState('subscribed')
        return
      }

      if (event === 'pusher:ping') {
        socket?.send(JSON.stringify({ event: 'pusher:pong', data: {} }))
        return
      }

      if (event === 'pusher:error') {
        onNotice?.(payload.data?.message ?? 'Socket error')
        return
      }

      if (event.startsWith('pusher')) return

      let data = payload.data

      if (typeof data === 'string') {
        try {
          data = JSON.parse(data)
        } catch {
          /* keep the raw string */
        }
      }

      onEvent?.(event, data, payload.channel)
    }

    socket.onerror = () => setState('offline')

    socket.onclose = () => {
      subscribed = false

      if (!closed) setState('offline')
      scheduleRetry()
    }
  }

  connect()

  return {
    close() {
      closed = true
      clearTimeout(retryTimer)
      retryTimer = null

      try {
        socket?.close()
      } catch {
        /* already gone */
      }
    },
    isOpen: () => subscribed,
  }
}
