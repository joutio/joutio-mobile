import { focusManager } from '@tanstack/react-query'
import { useIsFocused, useNavigation } from 'expo-router'
import { useState, useSyncExternalStore } from 'react'
import { AppState } from 'react-native'
import { useTransitionDone } from '@/design-system/lib/use-transition-done'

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

/** Ce qu'on lit d'un navigateur : sa position, et son parent. */
interface Navigator {
  getState: () => { type?: string; index?: number } | undefined
  getParent: () => Navigator | undefined
}

/** L'écran est arrivé par un empilement (lui ou un de ses parents) : une transition d'entrée est en cours. */
function isPushed(navigation: Navigator): boolean {
  for (let current: Navigator | undefined = navigation; current; current = current.getParent()) {
    const state = current.getState()
    if (state?.type === 'stack' && (state.index ?? 0) > 0) return true
  }
  return false
}

/**
 * Un écran de route est visible quand sa route a le focus, que l'app est au premier plan et que son entrée est finie
 * (`useScreenVisible` de `JoutioClientProvider`) : l'animation passe avant le réseau, des squelettes tiennent la place.
 * Une racine d'onglet n'a pas de transition et n'attend pas. Les onglets restent montés : seul l'onglet affiché se relit
 * sur un signal du fil.
 */
export function useScreenVisible(): boolean {
  const focused = useIsFocused()
  const navigation = useNavigation()
  const [pushed] = useState(() => isPushed(navigation as unknown as Navigator))
  const arrived = useTransitionDone(pushed)
  return useAppVisible() && focused && arrived
}
