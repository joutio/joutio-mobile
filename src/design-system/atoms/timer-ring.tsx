import { useEffect } from 'react'
import Animated, { Easing, ReduceMotion, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated'
import Svg, { Circle } from 'react-native-svg'
import { useReducedMotion } from '../motion'

export interface TimerRingProps {
  /** Secondes restantes, calculées par l'appelant. */
  seconds: number
  /** Durée totale. */
  total: number
  /** Couleur du texte qu'il précède. */
  color: string
  /** Diamètre en pt. */
  size?: number
}

const R = 6.5
const C = 2 * Math.PI * R
const AnimatedCircle = Animated.createAnimatedComponent(Circle)

/**
 * Petit anneau qui se vide, devant un nombre de secondes qui porte seul l'information. Comme celui de `RematchPrompt`, il
 * vise la fin de la seconde en cours : aucun saut au tic. Mouvement réduit : saut au tic.
 */
export function TimerRing({ seconds, total, color, size = 16 }: TimerRingProps) {
  const reduced = useReducedMotion()
  const target = Math.min(1, Math.max(0, (seconds - 1) / total))
  const left = useSharedValue(Math.min(1, Math.max(0, seconds / total)))
  useEffect(() => {
    left.value = reduced ? target : withTiming(target, { duration: 1000, easing: Easing.linear, reduceMotion: ReduceMotion.Never })
  }, [left, reduced, target])
  const ring = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - left.value) }))
  return (
    <Svg viewBox="0 0 16 16" width={size} height={size} fill="none" style={{ transform: [{ rotate: '-90deg' }] }}>
      <Circle cx={8} cy={8} r={R} stroke={color} strokeWidth={2.5} opacity={0.3} />
      <AnimatedCircle cx={8} cy={8} r={R} stroke={color} strokeWidth={2.5} strokeDasharray={`${C} ${C}`} animatedProps={ring} />
    </Svg>
  )
}
