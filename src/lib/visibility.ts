import { focusManager } from '@tanstack/react-query'
import { useIsFocused } from 'expo-router'
import { useSyncExternalStore } from 'react'
import { AppState } from 'react-native'

// Le premier plan de l'app, source unique : TanStack Query relit les écrans au retour (`refetchOnWindowFocus`) et
// `@joutio/client` en déduit la visibilité de chaque écran. `inactive` (iOS : centre de notifications, appel entrant) reste au premier
// plan : la connexion ne doit pas s'y couper.
focusManager.setEventListener((setFocused) => {
  const subscription = AppState.addEventListener('change', (state) => setFocused(state !== 'background'))
  return () => subscription.remove()
})

const subscribeFocus = (listener: () => void) => focusManager.subscribe(listener)
const isAppFocused = () => focusManager.isFocused()

/** L'app est au premier plan (`useAppVisible` de `JoutioClientProvider`). */
export function useAppVisible(): boolean {
  return useSyncExternalStore(subscribeFocus, isAppFocused)
}

/**
 * Un écran de route est visible quand sa route a le focus et que l'app est au premier plan (`useScreenVisible` de
 * `JoutioClientProvider`). Les onglets restent montés : seul l'onglet affiché se relit sur un signal du fil.
 */
export function useScreenVisible(): boolean {
  const focused = useIsFocused()
  return useAppVisible() && focused
}
