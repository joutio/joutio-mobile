import { useEffect, useState } from 'react'
import { StyleSheet } from 'react-native'
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { Button, type ButtonProps } from '../atoms/button'
import { buttonColors } from '../atoms/button-styles'
import { useReducedMotion } from '../motion'
import { useTheme } from '../theme/theme-provider'

export type CountdownButtonProps = Omit<ButtonProps, 'meta' | 'underlay'> & {
  /** Temps laissé pour appuyer, en ms : à la fin, l'action annoncée par l'écran part. Compté depuis le montage. */
  countdown: number
  /** À faux, le temps ne court pas encore : les secondes entières et le fond plein, le bouton déjà utilisable. */
  running?: boolean
}

/** Fond qui se vide vers la gauche, à vitesse constante (`jo-countdown` du lab). */
function Drain({ duration, color, running }: { duration: number; color: string; running: boolean }) {
  const left = useSharedValue(1)
  useEffect(() => {
    if (!running) return
    left.value = withTiming(0, { duration, easing: Easing.linear, reduceMotion: ReduceMotion.Never })
  }, [left, duration, running])
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: left.value }] }))
  return <Animated.View style={[StyleSheet.absoluteFill, { opacity: 0.15, backgroundColor: color, transformOrigin: 'left' }, style]} />
}

/** Bouton qui dit combien de temps il reste pour l'utiliser : les secondes, et un fond qui se vide. */
export function CountdownButton({ countdown, running = true, loading, variant = 'filled', tone = 'accent', ...props }: CountdownButtonProps) {
  const { colors } = useTheme()
  const reduced = useReducedMotion()
  const [seconds, setSeconds] = useState(() => Math.ceil(countdown / 1000))

  // `loading` suspend le temps ; l'action échouée, il repart entier, comme le fond qui se remonte.
  useEffect(() => {
    if (loading) return
    setSeconds(Math.ceil(countdown / 1000))
    if (!running) return
    const end = Date.now() + countdown
    const timer = setInterval(() => setSeconds(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 100)
    return () => clearInterval(timer)
  }, [countdown, running, loading])

  return (
    <Button
      {...props}
      variant={variant}
      tone={tone}
      loading={loading}
      meta={`${seconds} s`}
      underlay={loading || reduced ? undefined : <Drain duration={countdown} running={running} color={buttonColors(colors, variant, tone, false, false).foreground} />}
    />
  )
}
