import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'
import { scheduleOnRN } from 'react-native-worklets'
import { Text } from '../atoms/text'
import type { Icon } from '../icons'
import { peekSideOf, type PeekSide } from '../lib/peek-side'
import { playPullTick } from '../lib/pull-haptics'
import type { HoldSlide } from '../lib/use-hold'
import { timing, useReducedMotion } from '../motion'
import { alpha } from '../theme/color'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'

export type { PeekSide }

/** Le mouvement de la carte, tenu par le geste sur le thread UI. */
interface PeekMove {
  /** Sortie de l'éclair, de 0 à 1. */
  rise: SharedValue<number>
  /** 1 tant que l'appui dure ; s'efface ensuite. */
  shown: SharedValue<number>
  slide: SharedValue<number>
  lift: SharedValue<number>
}

const EXIT = timing('exit')

/** L'appui long de l'éclair : ce que la barre appelle (`hold`), et ce que la carte montre (`peek`). Lever le doigt sans avoir glissé ne choisit rien. */
export function usePresencePeek({ onChoose }: { onChoose: (side: PeekSide) => void }) {
  const [open, setOpen] = useState(false)
  const [side, setSide] = useState<PeekSide | null>(null)
  const rise = useSharedValue(0)
  const shown = useSharedValue(0)
  const slide = useSharedValue(0)
  const lift = useSharedValue(0)
  const current = useSharedValue<PeekSide | null>(null)

  const aim = useCallback((next: PeekSide | null) => {
    setSide(next)
    // Un cran net en choisissant une direction, à peine senti en y renonçant.
    playPullTick(next ? 'medium' : 'disarm')
  }, [])
  const begin = useCallback(() => {
    setSide(null)
    setOpen(true)
  }, [])

  const hold = useMemo<HoldSlide>(
    () => ({
      onProgress: (progress) => {
        'worklet'
        if (shown.value !== 1) {
          shown.value = 1
          slide.value = 0
          lift.value = 0
          current.value = null
          scheduleOnRN(begin)
        }
        rise.value = progress
      },
      onStart: () => {
        'worklet'
        rise.value = 1
      },
      onSlide: (dx, dy) => {
        'worklet'
        slide.value = dx
        lift.value = dy
        const next = peekSideOf(dx, dy)
        if (next === current.value) return
        current.value = next
        scheduleOnRN(aim, next)
      },
      onEnd: (cancelled) => {
        'worklet'
        // Lâché pendant le temps d'un appui court : rien n'était sorti.
        if (shown.value !== 1) return
        shown.value = withTiming(0, EXIT)
        rise.value = withTiming(0, EXIT)
        scheduleOnRN(setOpen, false)
        if (!cancelled && current.value) scheduleOnRN(onChoose, current.value)
      },
    }),
    [aim, begin, current, lift, onChoose, rise, shown, slide],
  )
  return { hold, peek: { move: { rise, shown, slide, lift }, open, side } }
}

/** L'arc des choix, centré sur l'éclair : rayon, épaisseur, et angle des deux côtés depuis la verticale. */
const ARC = { radius: 104, width: 88, angle: 58 } as const
const SIDE_X = ARC.radius * Math.sin((ARC.angle * Math.PI) / 180)
const SIDE_Y = ARC.radius * Math.cos((ARC.angle * Math.PI) / 180)
const ARC_HEIGHT = ARC.radius + ARC.width / 2
/** Centre de chaque choix, depuis celui de l'éclair : là où le doigt glisse pour le prendre. */
const SPOTS: Record<PeekSide, { x: number; y: number }> = { left: { x: -SIDE_X, y: SIDE_Y }, up: { x: 0, y: ARC.radius }, right: { x: SIDE_X, y: SIDE_Y } }
const SPOT_SIZE = 84

/** Centre de l'éclair, depuis le bas des onglets. */
const BOLT_CENTER = 76
/** La carte au plus près de l'éclair. */
const MIN_SCALE = 0.15
/** La carte suit le doigt jusque-là, et de moins en moins que lui. */
const FOLLOW_MAX = 120
const FOLLOW = 0.3
const TILT = 0.03

interface PeekChoice {
  icon: Icon
  label: string
  /** Ce que le choix fait, lu pendant qu'on le vise. */
  hint: string
}

export interface PresencePeekProps {
  move: PeekMove
  open: boolean
  /** Direction visée par le doigt ; `null` tant qu'il n'a pas assez glissé. */
  side: PeekSide | null
  /** Mon état actuel, lu tant qu'aucune direction n'est visée. */
  status: { icon: Icon; label: string }
  /** Je suis invisible : ma carte est estompée, sauf si je vise la droite. */
  hidden: boolean
  left: PeekChoice
  up: PeekChoice
  right: PeekChoice
  /** Ma carte ; estompée aussi quand je vise la gauche. */
  children: ReactNode
}

function Choice({ at, on, icon: IconComponent, label }: { at: PeekSide; on: boolean } & PeekChoice) {
  const { colors, radius } = useTheme()
  const accent = at === 'right'
  const color = !on ? colors.muted : accent ? colors.onAccent : colors.bg
  return (
    <View
      style={{
        position: 'absolute',
        left: '50%',
        marginLeft: SPOTS[at].x - SPOT_SIZE / 2,
        bottom: SPOTS[at].y - SPOT_SIZE / 2,
        width: SPOT_SIZE,
        height: SPOT_SIZE,
        paddingBottom: tokens.space[3],
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.full,
        backgroundColor: !on ? undefined : accent ? colors.accent : colors.text,
      }}
    >
      <IconComponent size={24} weight={on ? 'fill' : 'regular'} color={color} />
      <Text variant="caption" weight="600" color={color} numberOfLines={1}>
        {label}
      </Text>
    </View>
  )
}

/**
 * Ma carte, qui sort de l'éclair au rythme de l'appui long, et y rentre s'il est lâché avant la fin : ensuite, le doigt toujours posé, on
 * glisse vers un côté ou vers le haut pour choisir. Sous la barre, l'éclair reste devant.
 */
export function PresencePeek({ move: { rise, shown, slide, lift }, open, side, status, hidden, left, up, right, children }: PresencePeekProps) {
  const { colors, radius } = useTheme()
  const insets = useSafeAreaInsets()
  const reduced = useReducedMotion()
  const aimed = side && { left, up, right }[side]
  const dimmed = side === 'left' || (hidden && side !== 'right')

  const veil = useAnimatedStyle(() => ({ opacity: rise.value * shown.value }))
  const body = useAnimatedStyle(() => ({
    opacity: Math.min(1, rise.value * 6) * shown.value,
    transform: [{ scale: reduced ? 1 : MIN_SCALE + (1 - MIN_SCALE) * rise.value }],
  }))
  const choices = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, rise.value * 2 - 1)) }))
  const card = useAnimatedStyle(() => {
    if (reduced) return { transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: '0deg' }] }
    const x = Math.max(-FOLLOW_MAX, Math.min(FOLLOW_MAX, slide.value))
    const y = Math.max(-FOLLOW_MAX, Math.min(0, lift.value))
    return { transform: [{ translateX: x * FOLLOW }, { translateY: y * FOLLOW }, { rotate: `${x * TILT}deg` }] }
  })

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      style={[
        StyleSheet.absoluteFill,
        {
          justifyContent: 'flex-end',
          paddingHorizontal: tokens.space[6],
          paddingTop: insets.top + tokens.space[5],
          paddingBottom: insets.bottom + BOLT_CENTER,
        },
      ]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: alpha(colors.bg, 0.95) }, veil]} />
      {/* Le bas de l'arc est au centre de l'éclair. */}
      <Animated.View style={[{ flexShrink: 1, width: '100%', maxWidth: 360, alignSelf: 'center', gap: tokens.space[5], transformOrigin: 'bottom' }, body]}>
        {/* Estompée mais opaque : la page ne se lit pas au travers. */}
        <Animated.View style={[{ height: 400, flexShrink: 1, minHeight: 0, borderRadius: radius.xl, backgroundColor: colors.bg }, card]}>
          <View style={{ flex: 1, opacity: dimmed ? 0.4 : 1 }}>{children}</View>
        </Animated.View>
        <Animated.View
          accessibilityLiveRegion="polite"
          style={[{ minHeight: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: tokens.space[3] }, choices]}
        >
          {!aimed && <status.icon size={20} color={colors.muted} />}
          <Text variant="headline" align="center">
            {aimed ? aimed.hint : status.label}
          </Text>
        </Animated.View>
        <Animated.View style={[{ height: ARC_HEIGHT }, choices]}>
          <Svg
            width={2 * ARC_HEIGHT}
            height={ARC_HEIGHT}
            viewBox={`${-ARC_HEIGHT} ${-ARC_HEIGHT} ${2 * ARC_HEIGHT} ${ARC_HEIGHT}`}
            style={{ position: 'absolute', bottom: 0, left: '50%', marginLeft: -ARC_HEIGHT }}
          >
            <Path
              d={`M${-SIDE_X} ${-SIDE_Y}A${ARC.radius} ${ARC.radius} 0 0 1 ${SIDE_X} ${-SIDE_Y}`}
              fill="none"
              stroke={colors.raised}
              strokeWidth={ARC.width}
              strokeLinecap="round"
            />
          </Svg>
          <Choice at="left" on={side === 'left'} {...left} />
          <Choice at="up" on={side === 'up'} {...up} />
          <Choice at="right" on={side === 'right'} {...right} />
        </Animated.View>
      </Animated.View>
    </View>
  )
}
