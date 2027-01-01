import { useFocusEffect } from 'expo-router'
import { useKeyboardState } from 'react-native-keyboard-controller'
import { create } from 'zustand'

/** Écrans affichés qui occupent le joueur : duel, salon, recherche, formulaire. */
const useBusyScreens = create<{ count: number }>(() => ({ count: 0 }))

/** Occupe le joueur jusqu'à l'appel de ce qui est rendu : partant, il ne peut pas être choisi. */
export function occupy() {
  useBusyScreens.setState(({ count }) => ({ count: count + 1 }))
  return () => useBusyScreens.setState(({ count }) => ({ count: count - 1 }))
}

/** L'écran occupe le joueur tant qu'il est affiché ; recouvert par un autre, il reste monté et ne l'occupe plus. */
export const useBusyScreen = () => useFocusEffect(occupy)

/** Le joueur joue, cherche ou écrit. */
export function useBusy(): boolean {
  const typing = useKeyboardState((state) => state.isVisible)
  return useBusyScreens(({ count }) => count > 0) || typing
}
