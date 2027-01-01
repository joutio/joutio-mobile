import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useT } from '@/lib/i18n'
import { Text } from '../atoms/text'
import type { Hold } from '../lib/use-hold'
import { animateTo, useReducedMotion } from '../motion'
import { alpha } from '../theme/color'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'

/** La carte reste tant que le doigt est posé ; levé dès le dernier cran, le temps de lire « Tu es partant ». */
const OPEN_MIN_MS = 700

/** Taille de la carte à sa sortie de l'éclair, et juste avant de s'ouvrir en entier. */
const FROM = 0.1
const TO = 0.92

/** `follow` : sous le doigt. `open` : l'appui est allé au bout. */
type PeekState = 'closed' | 'follow' | 'open'

/** L'appui long de l'éclair : ce que la barre doit appeler (`hold`) et ce que la carte doit montrer (`peek`). */
export function useReadyPeek({ ready, onToggle }: { ready: boolean; onToggle: (ready: boolean) => void }) {
  const progress = useSharedValue(0)
  const [state, setState] = useState<PeekState>('closed')
  /** Ce que l'appui fait : partant, ou ne plus l'être. */
  const [starting, setStarting] = useState(true)
  const openedAt = useRef(-OPEN_MIN_MS)
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(closing.current), [])

  const onStart = useCallback(() => {
    clearTimeout(closing.current)
    setStarting(!ready)
    setState('follow')
  }, [ready])
  const onHold = useCallback(() => {
    setState('open')
    openedAt.current = performance.now()
    onToggle(!ready)
  }, [onToggle, ready])
  const onEnd = useCallback(() => {
    clearTimeout(closing.current)
    closing.current = setTimeout(() => setState('closed'), Math.max(0, openedAt.current + OPEN_MIN_MS - performance.now()))
  }, [])
  const hold: Hold = { progress, onStart, onHold, onEnd }
  return { hold, peek: { progress, state, starting } }
}

export interface ReadyPeekProps {
  progress: SharedValue<number>
  state: PeekState
  starting: boolean
  ready: boolean
  /** Ma carte ; estompée tant que je ne suis pas partant. */
  children: ReactNode
}

/** Ma carte, qui sort de l'éclair avec l'appui long, et ce que l'appui fait. Posée sous la barre : l'éclair reste devant. */
export function ReadyPeek({ progress, state, starting, ready, children }: ReadyPeekProps) {
  const t = useT()
  const { colors, radius } = useTheme()
  const insets = useSafeAreaInsets()
  const reduced = useReducedMotion()
  const [height, setHeight] = useState(0)
  const scale = useSharedValue(FROM)
  const shown = useSharedValue(0)
  // La carte suit l'appui sans rendu : vite lisible, puis plus lente à l'approche du dernier cran.
  useAnimatedReaction(
    () => progress.value,
    (value) => {
      if (value <= 0) return
      const eased = 1 - (1 - value) ** 2
      scale.value = reduced ? 1 : FROM + (TO - FROM) * eased
      shown.value = Math.min(1, eased * 4)
    },
    [reduced],
  )
  useEffect(() => {
    if (state === 'open') animateTo(scale, 1, 'expand', reduced)
    if (state !== 'closed') return
    animateTo(scale, FROM, 'exit', reduced)
    animateTo(shown, 0, 'exit', reduced)
  }, [state, scale, shown, reduced])
  const veil = useAnimatedStyle(() => ({ opacity: shown.value }))
  const card = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }))

  const done = state === 'open' && ready === starting
  const text = done ? (ready ? 'quickMatch.youAreReady' : 'quickMatch.youAreNotReady') : starting ? 'quickMatch.holdToStart' : 'quickMatch.holdToStop'
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden={state === 'closed'}
      importantForAccessibility={state === 'closed' ? 'no-hide-descendants' : 'auto'}
      style={[
        StyleSheet.absoluteFill,
        { justifyContent: 'flex-end', paddingHorizontal: tokens.space[8], paddingBottom: insets.bottom + 128, backgroundColor: alpha(colors.bg, 0.85) },
        veil,
      ]}
    >
      <Animated.View
        onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
        style={[
          { alignSelf: 'center', width: '100%', maxWidth: 360, alignItems: 'center', gap: tokens.space[5], transformOrigin: ['50%', height + 24, 0] },
          card,
        ]}
      >
        {/* Estompée mais opaque : la page ne se lit pas au travers. */}
        <View style={{ width: '100%', height: 400, borderRadius: radius.xl, backgroundColor: colors.bg }}>
          <View style={{ flex: 1, opacity: ready ? 1 : 0.5 }}>{children}</View>
        </View>
        <Text variant="headline" accessibilityLiveRegion="polite">
          {state === 'closed' ? ' ' : t(text)}
        </Text>
      </Animated.View>
    </Animated.View>
  )
}
