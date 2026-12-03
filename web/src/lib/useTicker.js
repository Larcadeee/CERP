import { useEffect, useState } from 'react'

/**
 * Re-renders on an interval so age timers and clocks stay honest without
 * refetching anything from the API.
 */
export function useTicker(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)

    return () => window.clearInterval(id)
  }, [intervalMs])

  return now
}
