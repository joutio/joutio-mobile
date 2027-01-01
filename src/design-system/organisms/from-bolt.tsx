import { useEffect, type ReactNode } from 'react'
import { useWindowDimensions } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { animateTo, useReducedMotion } from '../motion'

/** Du bas de la barre, hors zone sûre, au centre de l'éclair ; et son rayon. */
const BOLT_CENTER = 76
const BOLT_RADIUS = 28

/** Choisi par un autre joueur : l'écran du duel s'ouvre en cercle depuis l'éclair, où que l'on soit (`jo-from-bolt` du lab). */
export function FromBolt({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const reduced = useReducedMotion()
  const opened = useSharedValue(0)
  useEffect(() => animateTo(opened, 1, 'shutter', reduced), [opened, reduced])
  const x = width / 2
  const y = height - insets.bottom - BOLT_CENTER
  // Jusqu'aux coins du haut, les plus éloignés.
  const reach = Math.hypot(x, y)
  const from = BOLT_RADIUS / reach
  const circle = useAnimatedStyle(() => ({ transform: [{ scale: from + (1 - from) * opened.value }] }))
  // Le contenu garde sa place et sa taille à l'écran, le cercle seul grandit.
  const content = useAnimatedStyle(() => ({ transform: [{ scale: 1 / (from + (1 - from) * opened.value) }] }))
  return (
    <Animated.View
      style={[{ position: 'absolute', left: x - reach, top: y - reach, width: reach * 2, height: reach * 2, borderRadius: reach, overflow: 'hidden' }, circle]}
    >
      <Animated.View style={[{ position: 'absolute', left: reach - x, top: reach - y, width, height, transformOrigin: [x, y, 0] }, content]}>
        {children}
      </Animated.View>
    </Animated.View>
  )
}
