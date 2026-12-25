import { MIN_PENDING_MS } from '@joutio/client/core'
import { useRef, useState } from 'react'
import { haptic } from '../haptics'

/**
 * Pull-to-refresh : l'unique implémentation (verrou anti-doublon + retour haptique + `refreshing`, au moins
 * `MIN_PENDING_MS` comme toute attente).
 * Règle : tout geste de rafraîchissement vibre. La montée en crans (`usePullHaptics`) pose `felt` à l'armement ; sans
 * elle (armement non ressenti), `haptic('light')` une seule fois, après le verrou.
 * Aucun écran ne pose son propre `RefreshControl`/verrou : il passe par `Screen`, `ParallaxScreen`,
 * `CollapsibleTabsScreen` ou ce hook (garde-fou : `tests/refresh-haptic.test.cjs`).
 */
export function useGuardedRefresh(onRefresh?: () => Promise<unknown> | void) {
  const busy = useRef(false)
  const felt = useRef(false)
  const [refreshing, setRefreshing] = useState(false)
  const refresh = () => {
    if (!onRefresh || busy.current) return
    busy.current = true
    // Le natif ne vibre pas (et Android ne remonte pas la traction) : le retour haptique marque le déclenchement.
    if (!felt.current) haptic('light')
    felt.current = false
    setRefreshing(true)
    const held = new Promise((resolve) => setTimeout(resolve, MIN_PENDING_MS))
    const read = Promise.resolve()
      .then(onRefresh)
      .catch(() => undefined)
    Promise.all([read, held])
      .finally(() => {
        busy.current = false
        setRefreshing(false)
      })
  }
  return { refreshing, refresh, felt }
}
