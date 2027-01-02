import { useEffect } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated'
import { useReducedMotion } from '../motion'
import { useTheme } from '../theme/theme-provider'

const SIZE = 8
/** Un battement : s'estomper, puis revenir. */
const HALF_BEAT_MS = 800

/** Témoin façon « REC » : ce qui est en direct tant que l'écran est ouvert. Il bat, fixe en mouvement réduit. Toujours à côté d'un mot, un seul par écran. */
export function LiveDot({ style }: { style?: StyleProp<ViewStyle> }) {
  const { colors, radius } = useTheme()
  const reduced = useReducedMotion()
  const opacity = useSharedValue(1)
  useEffect(() => {
    opacity.value = 1
    if (reduced) return
    opacity.value = withRepeat(withTiming(0.35, { duration: HALF_BEAT_MS, easing: Easing.inOut(Easing.ease), reduceMotion: ReduceMotion.Never }), -1, true)
  }, [opacity, reduced])
  const beat = useAnimatedStyle(() => ({ opacity: opacity.value }))
  return <Animated.View style={[{ width: SIZE, height: SIZE, flexShrink: 0, borderRadius: radius.full, backgroundColor: colors.wrong }, beat, style]} />
}
