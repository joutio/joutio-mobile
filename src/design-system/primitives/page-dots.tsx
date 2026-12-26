import { useCallback, useEffect } from 'react'
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { interpolateColor, useAnimatedStyle, useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { animateTo, useReducedMotion } from '../motion'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { useT } from '@/lib/i18n'

export interface PageDotsProps {
  count: number
  /** Position courante, à partir de 0. */
  index: number
  /** Position fractionnaire d'un balayage (`usePagerPosition`) : les points suivent le doigt. Absente, ils vont à `index` en ressort. */
  position?: SharedValue<number>
  style?: StyleProp<ViewStyle>
}

const DOT = 6
const LONG = 20
const GAP = tokens.space[2] + 2
const STRETCH = LONG - DOT

/** `onPageScroll` du pager n'existe qu'à partir d'iOS 18. */
const PAGER_SCROLLS = Platform.OS !== 'ios' || parseInt(String(Platform.Version), 10) >= 18

/**
 * Position fractionnaire d'un `PagerView`, tenue sur le thread UI (aucun rendu React par frame) : `onPageScroll` va au
 * pager, `position` à `PageDots`.
 */
export function usePagerPosition(initialPage = 0) {
  const position = useSharedValue(initialPage)
  const onPageScroll = useCallback(
    (event: { nativeEvent: { position: number; offset: number } }) => {
      'worklet'
      position.value = event.nativeEvent.position + event.nativeEvent.offset
    },
    [position],
  )
  return PAGER_SCROLLS ? { position, onPageScroll } : { position: undefined, onPageScroll: undefined }
}

/**
 * Un point, en transformations seules (jamais `width` à chaque frame) : deux extrémités rondes et un centre qui
 * s'étire en `scaleX` depuis la gauche, l'ensemble glissant en `translateX`.
 */
function Dot({ dot, at }: { dot: number; at: SharedValue<number> }) {
  const { colors, radius } = useTheme()
  const { accent, muted, border } = colors
  // Part de la page courante dans ce point : 1 sur elle, 0 à une page ou plus.
  const share = useDerivedValue(() => Math.max(0, 1 - Math.abs(at.value - dot)))
  const color = useDerivedValue(() => interpolateColor(share.value, [0, 1], [dot < at.value ? muted : border, accent]))
  // Les points qui suivent la page courante sont décalés de son étirement.
  const slide = useAnimatedStyle(() => ({
    transform: [{ translateX: dot * (DOT + GAP) + STRETCH * Math.min(1, Math.max(0, dot - at.value)) }],
  }))
  const start = useAnimatedStyle(() => ({ backgroundColor: color.value }))
  const middle = useAnimatedStyle(() => ({ backgroundColor: color.value, transform: [{ scaleX: share.value }] }))
  const end = useAnimatedStyle(() => ({ backgroundColor: color.value, transform: [{ translateX: share.value * STRETCH }] }))
  const cap = { position: 'absolute', top: 0, left: 0, width: DOT, height: DOT, borderRadius: radius.xs } as const
  return (
    <Animated.View style={[{ position: 'absolute', top: 0, left: 0, width: LONG, height: DOT }, slide]}>
      <Animated.View style={[cap, start]} />
      <Animated.View style={[{ position: 'absolute', top: 0, left: DOT / 2, width: STRETCH, height: DOT, transformOrigin: 'left' }, middle]} />
      <Animated.View style={[cap, end]} />
    </Animated.View>
  )
}

/** Position dans un carrousel ou un parcours : le point courant s'étire en ambre. */
export function PageDots({ count, index, position, style }: PageDotsProps) {
  const t = useT()
  const reduced = useReducedMotion()
  const settled = useSharedValue(index)
  useEffect(() => animateTo(settled, index, 'sheet', reduced), [index, reduced, settled])
  const at = position ?? settled
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('ds.stepOf', { index: index + 1, count })}
      style={[{ width: Math.max(0, count - 1) * (DOT + GAP) + LONG, height: DOT }, style]}
    >
      {Array.from({ length: count }, (_, dot) => (
        <Dot key={dot} dot={dot} at={at} />
      ))}
    </View>
  )
}
