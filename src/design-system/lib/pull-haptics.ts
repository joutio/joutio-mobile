import { useCallback, useRef, type RefObject } from 'react'
import { useAnimatedReaction, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { haptic, type HapticName } from '../haptics'
import { PULL_HAPTIC_REST, pullHapticStep, type PullTick } from './pull-haptic-step'

const NAMES: Record<PullTick, HapticName> = { selection: 'selection', light: 'light', medium: 'medium', armed: 'heavy', disarm: 'selection' }

/** Joue un cran : tiré pour rafraîchir, ou appui long. */
export const playPullTick = (tick: PullTick) => haptic(NAMES[tick])

/** Joue un cran, et retient dans `felt` si l'armement est ressenti. */
function playTick(tick: PullTick, felt: RefObject<boolean>) {
  if (tick === 'armed') felt.current = true
  if (tick === 'disarm') felt.current = false
  playPullTick(tick)
}

/**
 * Vibration qui monte avec la traction, jusqu'à l'armement. Seul un tiré **au doigt** (`dragging`) vibre : ni le rebond
 * d'un défilement lancé, ni le retour du ressort, ni une lecture en cours. `felt` retient que l'armement a été
 * ressenti : le relâcher ne vibre pas une seconde fois.
 */
export function usePullHaptics(pull: SharedValue<number>, dragging: SharedValue<boolean>, refreshing: boolean, felt: RefObject<boolean>, threshold: number) {
  const state = useSharedValue(PULL_HAPTIC_REST)
  const play = useCallback((tick: PullTick) => playTick(tick, felt), [felt])
  useAnimatedReaction(
    () => pull.value,
    (value) => {
      if (refreshing || !dragging.value) {
        if (value <= 0) state.value = PULL_HAPTIC_REST
        return
      }
      const next = pullHapticStep(state.value, value / threshold)
      state.value = next.state
      if (next.tick) scheduleOnRN(play, next.tick)
    },
    [refreshing, threshold, play],
  )
}

/**
 * Même montée pour un geste natif (`modules/joutio-refresh`), qui ne prévient JS qu'au passage des crans : `progress`
 * négatif au relâcher.
 */
export function usePullMarks(felt: RefObject<boolean>) {
  const state = useRef(PULL_HAPTIC_REST)
  return (event: { nativeEvent: { progress: number } }) => {
    // Relâcher : rien à faire vibrer, la montée repart de zéro.
    if (event.nativeEvent.progress < 0) {
      state.current = PULL_HAPTIC_REST
      return
    }
    const next = pullHapticStep(state.current, event.nativeEvent.progress)
    state.current = next.state
    if (next.tick) playTick(next.tick, felt)
  }
}
