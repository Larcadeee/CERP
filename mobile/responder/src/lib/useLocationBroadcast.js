import { useEffect, useState } from 'react'
import * as Location from 'expo-location'
import { api } from './api'

/**
 * Streams the unit's GPS to Laravel while the responder is on duty.
 * Foreground only — no background task, so Expo Go behaves predictably.
 */
export function useLocationBroadcast(enabled) {
  const [state, setState] = useState({
    status: 'idle',
    coords: null,
    lastSentAt: null,
    error: null,
  })

  useEffect(() => {
    if (!enabled) {
      setState((current) => ({ ...current, status: 'idle' }))
      return undefined
    }

    let cancelled = false
    let subscription = null

    async function send(position) {
      const { latitude, longitude, accuracy, speed, heading } = position.coords

      if (cancelled) return

      setState((current) => ({
        ...current,
        status: 'sharing',
        coords: { latitude, longitude },
      }))

      try {
        await api.postLocation({
          latitude,
          longitude,
          accuracy: accuracy ?? null,
          speed: speed !== null && speed >= 0 ? speed : null,
          heading: heading !== null && heading >= 0 ? heading : null,
        })

        if (!cancelled) {
          setState((current) => ({
            ...current,
            status: 'sharing',
            lastSentAt: new Date().toISOString(),
            error: null,
          }))
        }
      } catch (error) {
        if (!cancelled) setState((current) => ({ ...current, error: error.message }))
      }
    }

    async function start() {
      try {
        const permission = await Location.requestForegroundPermissionsAsync()

        if (permission.status !== 'granted') {
          if (!cancelled) {
            setState((current) => ({
              ...current,
              status: 'denied',
              error: 'Location permission is needed to share your position with dispatch.',
            }))
          }
          return
        }

        const current = await Location.getLastKnownPositionAsync()

        if (current) await send(current)

        subscription = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, timeInterval: 15000, distanceInterval: 25 },
          send
        )
      } catch (error) {
        if (!cancelled) setState((state) => ({ ...state, status: 'error', error: error.message }))
      }
    }

    start()

    return () => {
      cancelled = true
      subscription?.remove?.()
    }
  }, [enabled])

  return state
}
