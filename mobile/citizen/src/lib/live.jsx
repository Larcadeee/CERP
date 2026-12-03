import { createContext, useContext, useEffect, useState } from 'react'
import { getBaseUrl, getToken } from './api'
import { connectRealtime } from './socket'

const LiveContext = createContext({ version: 0, state: 'offline', lastEvent: null })

const EVENTS = ['incident.updated', 'dispatch.updated', 'notification.created']

/**
 * The citizen's private channel: any status change, assignment move or alert the
 * desk makes for this person arrives here. Screens refetch when `version` bumps;
 * the intervals stay as a fallback so nothing is missed when the socket is down.
 */
export function LiveProvider({ userId, children }) {
  const [version, setVersion] = useState(0)
  const [state, setState] = useState('offline')
  const [lastEvent, setLastEvent] = useState(null)

  useEffect(() => {
    if (!userId) {
      setState('offline')
      return undefined
    }

    const handle = connectRealtime({
      appKey: process.env.EXPO_PUBLIC_REVERB_KEY,
      host: process.env.EXPO_PUBLIC_REVERB_HOST ?? '127.0.0.1',
      port: Number(process.env.EXPO_PUBLIC_REVERB_PORT ?? 8080),
      secure: (process.env.EXPO_PUBLIC_REVERB_SCHEME ?? 'http') === 'https',
      authEndpoint: `${getBaseUrl()}/broadcasting/auth`,
      getToken,
      channel: `private-users.${userId}`,
      onState: (next) => setState(next),
      onEvent: (name, payload) => {
        if (!EVENTS.includes(name)) return

        setVersion((current) => current + 1)
        setLastEvent({ name, at: Date.now(), payload })
      },
    })

    return () => handle.close()
  }, [userId])

  return (
    <LiveContext.Provider value={{ version, state, lastEvent }}>{children}</LiveContext.Provider>
  )
}

export function useLive() {
  return useContext(LiveContext)
}
