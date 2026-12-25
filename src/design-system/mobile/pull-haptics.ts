import { useCallback, type RefObject } from 'react'
import { useAnimatedReaction, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { haptic, type HapticName } from '../haptics'
import { PULL_HAPTIC_REST, pullHapticStep, type PullTick } from './pull-haptic-step'

const NAMES: Record<PullTick, HapticName> = { selection: 'selection', light: 'light', medium: 'medium', armed: 'heavy', disarm: 'selection' }

/**
 * Vibration qui monte avec la traction, jusqu'à l'armement. Seul un tiré **au doigt** (`dragging`) vibre : ni le rebond
 * d'un défilement lancé, ni le retour du ressort, ni une lecture en cours. `felt` retient que l'armement a été
 * ressenti : le relâcher ne vibre pas une seconde fois.
 */
export function usePullHaptics(pull: SharedValue<number>, dragging: SharedValue<boolean>, refreshing: boolean, felt: RefObject<boolean>, threshold: number) {
  const state = useSharedValue(PULL_HAPTIC_REST)
  const play = useCallback(
    (tick: PullTick) => {
      if (tick === 'armed') felt.current = true
      if (tick === 'disarm') felt.current = false
      haptic(NAMES[tick])
    },
    [felt],
  )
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
