import { useEffect, useRef, useState } from 'react'
import { Easing, ReduceMotion, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { tokens } from './tokens.generated'

/**
 * Étape d'une keyframe : `[position de 0 à 1 dans la séquence, valeur]`, puis au besoin la courbe du segment qui en part
 * (`animation-timing-function` d'une keyframe) ; `base` sans elle.
 */
export type Stop = readonly [number, number, ((progress: number) => number)?]

const curveOf = ({ easing }: (typeof tokens.motion)['base' | 'shutter' | 'exit']) => {
  const [x1, y1, x2, y2] = easing.points
  return Easing.bezierFn(x1, y1, x2, y2)
}
const BASE = curveOf(tokens.motion.base)
/** Volets qui se ferment : ils accélèrent puis freinent à la jonction. */
export const SHUTTER = curveOf(tokens.motion.shutter)
/** Ce qui quitte l'écran en accélérant. */
export const EXIT = curveOf(tokens.motion.exit)

/**
 * Valeur d'une keyframe CSS (`@keyframes` du lab) à la position `t` : interpolation entre les deux étapes qui
 * l'encadrent, avec la courbe de chaque segment, comme `animation-timing-function` en CSS.
 */
export function keyframe(t: number, stops: readonly Stop[]): number {
  'worklet'
  const first = stops[0]
  if (!first) return 0
  if (t <= first[0]) return first[1]
  for (let index = 1; index < stops.length; index += 1) {
    const to = stops[index]
    const from = stops[index - 1]
    if (!to || !from) break
    if (t <= to[0]) {
      const span = to[0] - from[0]
      const local = span <= 0 ? 1 : (t - from[0]) / span
      return from[1] + (to[1] - from[1]) * (from[2] ?? BASE)(local)
    }
  }
  return stops[stops.length - 1]?.[1] ?? 0
}

/**
 * Progression linéaire de 0 à 1 d'une séquence de `duration` ms, démarrée à `elapsedMs` (le serveur peut être déjà
 * avancé : on reprend la séquence là où elle en est, jamais du début). Sous mouvement réduit ou sans `animated`, elle
 * reste sur `held` (l'état tenu). `onComplete` est **toujours** appelé à la fin, mouvement réduit compris.
 */
export function useTimeline({
  duration,
  elapsedMs = 0,
  animated,
  held,
  onComplete,
}: {
  duration: number
  elapsedMs?: number
  animated: boolean
  /** Position affichée sans animation. */
  held: number
  onComplete?: () => void
}): SharedValue<number> {
  const start = Math.min(1, Math.max(0, elapsedMs / duration))
  const progress = useSharedValue(animated ? start : held)

  useEffect(() => {
    const remaining = Math.max(0, duration - elapsedMs)
    if (!animated) {
      progress.value = held
      if (!onComplete) return
      const timer = setTimeout(onComplete, remaining)
      return () => clearTimeout(timer)
    }
    progress.value = start
    progress.value = withTiming(1, { duration: remaining, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (finished) => {
      if (finished && onComplete) scheduleOnRN(onComplete)
    })
    return undefined
    // Une séquence par montage : l'écran remonte le composant pour en rejouer une.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return progress
}

/** Milieu de la tenue des scènes d'intro (`IntroStage`), où rien ne bouge : la séquence peut y attendre. */
const HOLD_AT = 0.5

/**
 * Comme `useTimeline`, avec une pause au milieu de la tenue tant que la suite n'est pas `ready` ; `held` dit que ce
 * milieu est atteint, `waiting` qu'elle y attend.
 * Sans `animated`, elle reste sur `held` et finit quand le temps est passé et la suite prête.
 */
export function useHeldTimeline({
  duration,
  elapsedMs = 0,
  animated,
  held,
  ready,
  stays = false,
  onComplete,
}: {
  duration: number
  elapsedMs?: number
  animated: boolean
  held: number
  ready: boolean
  /** La séquence s'arrête à la tenue : c'est l'écran suivant qui la recouvre. */
  stays?: boolean
  onComplete?: () => void
}): { t: SharedValue<number>; held: boolean; waiting: boolean } {
  const start = useRef(Math.min(stays ? HOLD_AT : 1, Math.max(0, elapsedMs / duration))).current
  const t = useSharedValue(animated ? start : held)
  const [reached, setReached] = useState(false)
  const complete = useRef(onComplete)
  useEffect(() => {
    complete.current = onComplete
  })

  useEffect(() => {
    if (!animated) {
      t.value = held
      // Le temps de la séquence passe dans Reanimated, sans mouvement : la valeur reste sur `held`.
      t.value = withDelay(
        Math.max(0, duration - elapsedMs),
        withTiming(held, { duration: 0, reduceMotion: ReduceMotion.Never }, (finished) => {
          if (finished) scheduleOnRN(setReached, true)
        }),
        ReduceMotion.Never,
      )
      return undefined
    }
    t.value = start
    t.value = withTiming(Math.max(start, HOLD_AT), { duration: duration * Math.max(0, HOLD_AT - start), easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (finished) => {
      if (finished) scheduleOnRN(setReached, true)
    })
    return undefined
    // Une séquence par montage : l'écran remonte le composant pour en rejouer une.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!reached || !ready || stays) return
    const done = () => complete.current?.()
    if (!animated) return done()
    const from = Math.max(start, HOLD_AT)
    t.value = from
    t.value = withTiming(1, { duration: duration * (1 - from), easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (finished) => {
      if (finished) scheduleOnRN(done)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reached, ready, stays])

  return { t, held: reached, waiting: reached && !ready }
}
