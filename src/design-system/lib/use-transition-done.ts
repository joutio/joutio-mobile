import { useNavigation } from 'expo-router'
import { useEffect, useState } from 'react'

/** Repli si l'événement de fin de transition n'arrive pas (écran racine, animation désactivée). */
const FALLBACK_MS = 450

/** Écrans dont l'entrée est passée : ce qui s'y monte ensuite n'attend pas un événement déjà reçu. */
const entered = new WeakSet<object>()

/**
 * Vrai une fois l'animation d'entrée de l'écran terminée : on y attend pour monter le contenu lourd (listes, onglets)
 * et l'écran s'ouvre tout de suite, des squelettes à la place, sans saccade pendant la transition. `enabled` à `false`
 * pour une racine d'onglet, qui n'a pas de transition d'entrée : vrai d'emblée, sans attendre le repli de 450 ms.
 */
export function useTransitionDone(enabled = true): boolean {
  const navigation = useNavigation()
  const [done, setDone] = useState(() => !enabled || entered.has(navigation))
  useEffect(() => {
    if (!enabled) return
    const finish = () => {
      entered.add(navigation)
      setDone(true)
    }
    const timer = setTimeout(finish, FALLBACK_MS)
    // `transitionEnd` (native-stack) n'est pas typé sur la navigation générique d'expo-router.
    const unsubscribe = (navigation.addListener as (event: string, callback: () => void) => () => void)('transitionEnd', finish)
    return () => {
      clearTimeout(timer)
      unsubscribe()
    }
  }, [navigation, enabled])
  return done
}
