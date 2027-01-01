import { useEffect, useRef, useState } from 'react'
import { cancelAnimation, Easing, ReduceMotion, useAnimatedReaction, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { haptic } from '../haptics'
import { PULL_HAPTIC_REST, pullHapticStep } from './pull-haptic-step'
import { playPullTick } from './pull-haptics'

/** Durée d'un appui long : assez pour sentir la vibration monter, et pour lâcher si on ne le voulait pas. */
const HOLD_MS = 900

/** Le temps d'un appui court, où rien ne se montre ni ne vibre. */
const HOLD_DELAY_MS = 200

/** Lâché entre cette durée et `HOLD_MS`, l'appui est abandonné : ni court, ni long. */
const PRESS_MAX_MS = 250

export interface Hold {
  /** De 0 à 1 pendant l'appui long, image par image ; revient à 0 quand le doigt se lève. */
  progress: SharedValue<number>
  /** Le doigt se pose : l'appui sera peut-être long. */
  onStart: () => void
  /** L'appui long est allé au bout, doigt encore posé. */
  onHold: () => void
  /** Le doigt se lève, avant la fin ou après. */
  onEnd: () => void
}

/**
 * Appui court ou long sur un même bouton. La vibration monte par les crans du tiré pour rafraîchir ; l'appui long part au bout de
 * `HOLD_MS`, et le relâcher qui suit ne compte pas pour un appui court. `holding` : le doigt est posé. Sans `hold`, un bouton ordinaire.
 */
export function useHold({ onPress, hold }: { onPress: () => void; hold?: Hold }) {
  const own = useSharedValue(0)
  const progress = hold?.progress ?? own
  const ticks = useSharedValue(PULL_HAPTIC_REST)
  const [holding, setHolding] = useState(false)
  const pressedAt = useRef(0)
  /** Le relâcher ne vaut pas un appui court : l'appui long est parti, ou abandonné. */
  const consumed = useRef(false)
  useEffect(() => () => cancelAnimation(progress), [progress])

  useAnimatedReaction(
    () => progress.value,
    (value) => {
      if (value <= 0) {
        ticks.value = PULL_HAPTIC_REST
        return
      }
      const next = pullHapticStep(ticks.value, value)
      ticks.value = next.state
      if (next.tick) scheduleOnRN(playPullTick, next.tick)
    },
  )

  const complete = () => {
    consumed.current = true
    hold?.onHold()
  }
  const handlers = {
    onPressIn: () => {
      consumed.current = false
      if (!hold) return
      pressedAt.current = performance.now()
      setHolding(true)
      hold.onStart()
      progress.value = withDelay(
        HOLD_DELAY_MS,
        withTiming(1, { duration: HOLD_MS - HOLD_DELAY_MS, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (finished) => {
          if (finished) scheduleOnRN(complete)
        }),
        ReduceMotion.Never,
      )
    },
    onPressOut: () => {
      if (!hold) return
      if (performance.now() - pressedAt.current > PRESS_MAX_MS) consumed.current = true
      cancelAnimation(progress)
      progress.value = 0
      setHolding(false)
      hold.onEnd()
    },
    onPress: () => {
      if (consumed.current) return
      haptic('selection')
      onPress()
    },
  }
  return { holding, progress, handlers }
}
