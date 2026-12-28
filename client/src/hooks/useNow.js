import { useEffect, useState } from 'react'

/** The time, refreshed every minute, for what counts down or changes with the day. */
export function useNow(every = 60 * 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), every)
    return () => clearInterval(t)
  }, [every])
  return now
}
