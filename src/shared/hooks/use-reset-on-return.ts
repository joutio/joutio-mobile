import { useFocusEffect } from 'expo-router'
import { useCallback } from 'react'

/**
 * Une action qui ouvre un écran garde son bouton en attente jusqu'à ce qu'il soit couvert ; elle revient au repos quand
 * l'écran reprend le focus. `reset` est celui de la mutation, stable.
 */
export function useResetOnReturn(reset: () => void) {
  useFocusEffect(useCallback(() => reset(), [reset]))
}
