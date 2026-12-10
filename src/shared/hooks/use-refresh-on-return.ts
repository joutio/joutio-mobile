import { useRefreshStale } from '@joutio/client/core/query'
import { usePathname } from 'expo-router'
import { useEffect } from 'react'
import { AppState } from 'react-native'

/**
 * Les écrans d'onglets restent montés : leurs lectures « à l'ouverture » sont relues ici, à chaque changement d'écran
 * et au retour de l'app au premier plan.
 */
export function useRefreshOnReturn() {
  const refreshStale = useRefreshStale()
  const pathname = usePathname()

  useEffect(() => {
    refreshStale()
  }, [pathname, refreshStale])

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshStale()
    })
    return () => subscription.remove()
  }, [refreshStale])
}
