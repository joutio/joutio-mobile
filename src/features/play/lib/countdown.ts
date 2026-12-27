import { useEffect, useState } from 'react'
import { readServerNow } from '@/lib/realtime/server-clock'

/** Horloge serveur, relue chaque seconde (décompte d'expiration, cadence de la relance). */
export function useServerNow(intervalMs = 1000) {
  const [now, setNow] = useState(readServerNow)
  useEffect(() => {
    const timer = setInterval(() => setNow(readServerNow()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}

/** Secondes restantes avant une échéance serveur, relues 4 fois par seconde (horloge locale corrigée). */
export function useSecondsUntil(at: string | null | undefined) {
  const [now, setNow] = useState(readServerNow)
  useEffect(() => {
    if (!at) return
    const timer = setInterval(() => setNow(readServerNow()), 250)
    return () => clearInterval(timer)
  }, [at])
  return at ? Math.max(0, Math.ceil((Date.parse(at) - now) / 1000)) : 0
}
