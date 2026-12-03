import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { getBaseUrl, getToken } from './api'
import { connectRealtime } from './socket'

const LiveContext = createContext({ version: 0, state: 'offline', lastEvent: null })

const EVENTS = ['dispatch.assigned', 'dispatch.updated', 'incident.updated', 'notification.created']

/**
 * Private-channel WebSocket to Laravel Reverb for the signed-in responder.
 * Each event bumps `version`, and screens refetch when it changes. If the
 * socket is unavailable the app reports `offline` and keeps its polling.
 */
export function LiveProvider({ userId, children }) {
  const [version, setVersion] = useState(0)
  const [state, setState] = useState('offline')
  const [lastEvent, setLastEvent] = useState(null)
  const [notice, setNotice] = useState(null)
  const handleRef = useRef(null)

  useEffect(() => {
    if (!userId) {
      setState('offline')
      return undefined
    }

    setNotice(null)

    const handle = connectRealtime({
      appKey: process.env.EXPO_PUBLIC_REVERB_KEY,
      host: process.env.EXPO_PUBLIC_REVERB_HOST ?? '127.0.0.1',
      port: Number(process.env.EXPO_PUBLIC_REVERB_PORT ?? 8080),
      secure: (process.env.EXPO_PUBLIC_REVERB_SCHEME ?? 'http') === 'https',
      authEndpoint: `${getBaseUrl()}/broadcasting/auth`,
      getToken,
      channel: `private-users.${userId}`,
      onState: (next) => setState(next),
      onNotice: (message) => setNotice(message),
      onEvent: (name, payload) => {
        if (!EVENTS.includes(name)) return

        setVersion((current) => current + 1)
        setLastEvent({ name, at: Date.now(), payload })
      },
    })

    handleRef.current = handle

    return () => {
      handleRef.current = null
      handle.close()
    }
  }, [userId])

  return (
    <LiveContext.Provider value={{ version, state, lastEvent, notice }}>{children}</LiveContext.Provider>
  )
}

export function useLive() {
  return useContext(LiveContext)
}
