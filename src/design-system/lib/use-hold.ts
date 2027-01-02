import { useEffect } from 'react'
import { usePanGesture } from 'react-native-gesture-handler'
import { cancelAnimation, Easing, ReduceMotion, useAnimatedReaction, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { haptic } from '../haptics'
import { PULL_HAPTIC_REST, pullHapticStep } from './pull-haptic-step'
import { playPullTick } from './pull-haptics'

/** Durée d'un appui long : assez pour voir la bordure se remplir et sentir la vibration monter, et pour lâcher si on ne le voulait pas. */
const HOLD_MS = 900

/** Le temps d'un appui court, où rien ne se montre ni ne vibre. */
const HOLD_DELAY_MS = 200

/** Lâché entre cette durée et `HOLD_MS`, l'appui est abandonné : ni court, ni long. */
const PRESS_MAX_MS = 250

/** Appui long qui se poursuit : le doigt reste posé et glisse pour choisir. Ces fonctions sont des worklets. */
export interface HoldSlide {
  /** Avancement de l'appui, de 0 à 1, à chaque image une fois passé `HOLD_DELAY_MS`. */
  onProgress: (progress: number) => void
  /** L'appui est allé au bout, doigt encore posé. */
  onStart: () => void
  /** Écart depuis le début de l'appui ; `dy` négatif vers le haut. */
  onSlide: (dx: number, dy: number) => void
  /** Le doigt se lève ; `cancelled` : avant le bout de l'appui, ou le système a repris le geste. */
  onEnd: (cancelled: boolean) => void
}

/** Un appui trop long pour être court : reconnu, `Pressable` n'appelle pas `onPress` au relâcher. */
const abandon = () => undefined

/**
 * Appui court ou long sur un même bouton. L'appui long part au bout de `HOLD_MS`, doigt encore posé, puis son glissement est suivi ; la
 * vibration monte par les crans du tiré pour rafraîchir. Un doigt qui bouge avant la fin l'abandonne. Sans `hold`, un bouton ordinaire.
 */
export function useHold({ onPress, hold }: { onPress: () => void; hold?: HoldSlide }) {
  const progress = useSharedValue(0)
  const ticks = useSharedValue(PULL_HAPTIC_REST)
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
      hold?.onProgress(value)
    },
    [hold],
  )

  const gesture = usePanGesture({
    enabled: hold !== undefined,
    activateAfterLongPress: HOLD_MS,
    onBegin: () => {
      'worklet'
      progress.value = withDelay(
        HOLD_DELAY_MS,
        withTiming(1, { duration: HOLD_MS - HOLD_DELAY_MS, easing: Easing.linear, reduceMotion: ReduceMotion.Never }),
        ReduceMotion.Never,
      )
    },
    onActivate: () => {
      'worklet'
      hold?.onStart()
    },
    onUpdate: (event) => {
      'worklet'
      hold?.onSlide(event.translationX, event.translationY)
    },
    onFinalize: (event) => {
      'worklet'
      cancelAnimation(progress)
      progress.value = 0
      hold?.onEnd(event.canceled)
    },
  })

  const handlers = {
    delayLongPress: PRESS_MAX_MS,
    onLongPress: hold && abandon,
    onPress: () => {
      haptic('selection')
      onPress()
    },
  }
  return { progress, gesture, handlers }
}
