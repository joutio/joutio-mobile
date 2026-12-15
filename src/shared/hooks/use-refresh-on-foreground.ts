import { useRefreshStale } from '@joutio/client/core/query'
import { useEffect } from 'react'
import { AppState } from 'react-native'

/**
 * Les écrans d'onglets restent montés : leurs lectures « à l'ouverture » (`READ_ON_OPEN`) sont relues au retour de l'app
 * au premier plan, jamais à un changement d'onglet. Relire à chaque bascule relisait les pages de tous les onglets
 * montés et rendait de nouveau chacun d'eux (≈ 90 % du coût d'une bascule, mesure du 2026-12-15). Entre deux retours
 * au premier plan, une page change par le temps réel (`invalidates`) et le tiré pour rafraîchir.
 */
export function useRefreshOnForeground() {
  const refreshStale = useRefreshStale()

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshStale()
    })
    return () => subscription.remove()
  }, [refreshStale])
}
