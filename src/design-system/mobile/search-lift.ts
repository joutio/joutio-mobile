import { useLayoutEffect, useState } from 'react'
import { useAnimatedReaction, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { animateTo, useReducedMotion } from '../motion'
import { MORPHING_BAR_HEIGHT } from './morphing-header'

/**
 * Prise de focus d'un champ de recherche sous un grand titre (`UISearchController`) : barre, champ et contenu montent
 * **d'un seul bloc**, le champ poussant la barre sous la barre d'état. Rien n'est remis en page : deux translations,
 * sur le thread UI. L'annulation les rejoue à l'envers.
 */
export function useSearchLift(active: boolean, scrollY: SharedValue<number>, titleHeight: number) {
  const reduced = useReducedMotion()
  const full = MORPHING_BAR_HEIGHT + titleHeight
  const progress = useSharedValue(active ? 1 : 0)
  /** Montée du contenu : celle de la barre au moment du focus. */
  const shift = useSharedValue(0)
  // Jusqu'à la fin du retour, le contenu dépasse en bas de ce qu'il a monté.
  const [settled, setSettled] = useState(true)

  // Au commit, avec « Annuler » : un effet passif partirait quelques images plus tard sur Android.
  useLayoutEffect(() => {
    if (active) {
      shift.value = full - Math.max(0, Math.min(titleHeight, scrollY.value))
      setSettled(false)
    }
    animateTo(progress, active ? 1 : 0, 'base', reduced, active ? undefined : () => setSettled(true))
  }, [active, reduced, full, titleHeight, scrollY, progress, shift])

  // Les résultats repartent du haut pendant la saisie : la liste vient alors se coller sous le champ, sans la place du titre.
  useAnimatedReaction(
    () => scrollY.value,
    (y) => {
      if (active) shift.value = Math.max(shift.value, full - Math.max(0, Math.min(titleHeight, y)))
    },
    [active, full, titleHeight],
  )

  // Le champ finit toujours sous la barre d'état, quel que soit le défilement.
  const barStyle = useAnimatedStyle(
    () => ({ transform: [{ translateY: -progress.value * (full - Math.max(0, Math.min(titleHeight, scrollY.value))) }] }),
    [full, titleHeight],
  )
  const contentStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -progress.value * shift.value }] }))

  return { barStyle, contentStyle, overflow: settled && !active ? 0 : full }
}
