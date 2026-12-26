import { useCallback } from 'react'
import { Platform } from 'react-native'
import { usePanGesture, useNativeGesture, useSimultaneousGestures } from 'react-native-gesture-handler'
import { useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { PULL_THRESHOLD } from './pull-threshold'

/** Ressort du retour de l'image, comme le rebond d'iOS. */
const SPRING = { damping: 26, stiffness: 260, mass: 1 }

/** Vers le seuil, sans le traverser : la pastille et la vibration ne doivent pas se réarmer. */
const HOLD_SPRING = { ...SPRING, overshootClamping: true }

/** Résistance d'UIScrollView : quasi libre au départ, de plus en plus dure. */
function rubberBand(distance: number, dimension: number) {
  'worklet'
  const c = 0.55
  return (1 - 1 / ((distance * c) / dimension + 1)) * dimension
}

/**
 * Tiré en haut de page sur **Android** (2026-11-07) : un `ScrollView` Android ne descend jamais sous 0, l'image de
 * l'en-tête ne pouvait donc pas zoomer comme au rebond d'iOS. Ce pan observe les touches
 * en simultané avec le geste natif, laissant le défilement intact, signale le relâcher (`onRelease`) et renvoie une traction
 * (`pull`, pt après résistance) tant que la page est en haut et que le doigt descend ; armée au relâcher, elle reste au
 * seuil jusqu'à `settle`. L'appelant lit
 * `scroll - pull` à la place du défilement. Sur iOS, rien : le rebond natif donne déjà un défilement négatif.
 */
export function useOverscrollStretch(scroll: SharedValue<number>, onRelease?: (distance: number) => void, dimension = 600) {
  const pull = useSharedValue(0)
  const startY = useSharedValue(Number.NaN)
  const startX = useSharedValue(0)
  /** Doigt posé : la traction qui suit le relâcher (ressort) n'est plus un geste. */
  const dragging = useSharedValue(false)
  const release = () => {
    'worklet'
    dragging.value = false
    startY.value = Number.NaN
    if (pull.value !== 0) {
      if (onRelease) scheduleOnRN(onRelease, pull.value)
      // Traction armée : la page attend au seuil que la lecture parte (`settle`). Revenir à 0 avant ferait disparaître
      // la pastille, puis réapparaître.
      const armed = onRelease !== undefined && pull.value >= PULL_THRESHOLD
      pull.value = withSpring(armed ? PULL_THRESHOLD : 0, armed ? HOLD_SPRING : SPRING)
    }
  }
  const settle = useCallback(() => {
    pull.value = withSpring(0, SPRING)
  }, [pull])
  const pan = usePanGesture({
    enabled: Platform.OS === 'android',
    activeOffsetY: [-4, 4],
    failOffsetX: [-12, 12],
    onTouchesDown: (event) => {
      'worklet'
      startY.value = Number.NaN
      const touch = event.allTouches[0]
      if (!touch) return
      dragging.value = true
      startX.value = touch.absoluteX
      if (scroll.value <= 0) startY.value = touch.absoluteY
    },
    onTouchesMove: (event) => {
      'worklet'
      const touch = event.allTouches[0]
      if (!touch) return
      if (scroll.value > 0) {
        // La page a défilé : la traction repart du doigt quand elle reviendra en haut.
        startY.value = Number.NaN
        pull.value = 0
        return
      }
      if (Number.isNaN(startY.value)) startY.value = touch.absoluteY
      const over = touch.absoluteY - startY.value
      // Balayage horizontal (pager d'onglets, rail) : pas de zoom.
      if (Math.abs(touch.absoluteX - startX.value) > Math.max(24, over)) {
        pull.value = 0
        return
      }
      pull.value = over > 0 ? rubberBand(over, dimension) : 0
    },
    onTouchesUp: release,
    onTouchesCancel: release,
  })
  // The native scroll/refresh may activate while this observer is still BEGAN.
  // Keep both simultaneous so Android does not cancel the touch observation.
  const native = useNativeGesture({ enabled: Platform.OS === 'android', disallowInterruption: false })
  const gesture = useSimultaneousGestures(pan, native)
  return { pan: gesture, pull, dragging, settle }
}
