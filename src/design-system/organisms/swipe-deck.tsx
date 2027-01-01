import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native'
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { Skeleton } from '../atoms/skeleton'
import { Text } from '../atoms/text'
import { animateTo, timing, useReducedMotion } from '../motion'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'

export type SwipeDirection = 'left' | 'right'

export interface DeckCard {
  key: string
  content: ReactNode
}

/** `expired` : la carte n'est plus valable, elle s'efface sur place. */
export interface DeckExit {
  key: string
  direction: SwipeDirection | 'expired'
}

export interface SwipeDeckProps {
  /** La première est sur le dessus. */
  cards: readonly DeckCard[]
  /** Ce que veut dire chaque côté, montré pendant le geste. */
  labels: Record<SwipeDirection, string>
  /** Carte qui s'en va : posée par l'écran, que le départ vienne d'un geste (`onRelease`) ou d'un bouton. */
  exit?: DeckExit
  /** Carte lâchée assez loin d'un côté : l'écran répond par `exit`. */
  onRelease: (exit: DeckExit) => void
  /** Carte sortie : l'écran la retire. */
  onExited: (exit: DeckExit) => void
  style?: StyleProp<ViewStyle>
}

/** Distance à partir de laquelle une carte lâchée s'en va. */
const RELEASE_DISTANCE = 96
/** Un lancer bref suffit : vitesse (pt/s) et distance à partir desquelles la carte s'en va. */
const FLICK_SPEED = 500
const FLICK_DISTANCE = 24
/** Cartes visibles dans la pile. */
const DEPTH = 3
/** Inclinaison d'une carte qui sort, en degrés. */
const EXIT_TILT = 12

const STAGE: ViewStyle = { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[7] }
/** Gabarit d'une carte, le même sur tous les écrans : aligné sur les boutons d'un téléphone, réduit seulement quand la place manque. */
const CARD_SIZE: ViewStyle = { width: '100%', maxWidth: 392, flexBasis: 432, flexGrow: 0, flexShrink: 1, minHeight: 0 }

/** Le mouvement de la carte du dessus. `card` : sa clé ; les cartes rendues ensuite l'ignorent, sans rien remettre à zéro. */
interface Move {
  card: SharedValue<string | undefined>
  distance: SharedValue<number>
  /** Avancée des cartes de dessous, de 0 à 1. */
  progress: SharedValue<number>
  /** Effacement sur place d'une carte expirée, de 0 à 1. */
  fade: SharedValue<number>
}

/**
 * Pile de cartes à glisser à gauche ou à droite. Le geste double deux boutons de l'écran, jamais l'inverse : la pile ne
 * porte aucune action que le lecteur d'écran n'atteigne. Gesture Handler et Reanimated tiennent le geste et le mouvement ; les
 * cartes de dessous avancent avec lui, et la suivante est déjà posée quand celle du dessus est sortie.
 */
export function SwipeDeck({ cards, labels, exit, onRelease, onExited, style }: SwipeDeckProps) {
  const reduced = useReducedMotion()
  const window = useWindowDimensions()
  const [width, setWidth] = useState(window.width)
  const move: Move = { card: useSharedValue<string | undefined>(undefined), distance: useSharedValue(0), progress: useSharedValue(0), fade: useSharedValue(0) }
  const { card, distance, progress, fade } = move
  const top = cards[0]?.key
  const leaving = exit && exit.key === top ? exit : undefined

  const leave = useEffectEvent(({ key, direction }: DeckExit) => {
    // Un départ par bouton commence au repos ; un départ par geste continue d'où la carte a été lâchée.
    if (card.value !== key) {
      card.value = key
      distance.value = 0
      progress.value = 0
    }
    fade.value = 0
    const exited = () => onExited({ key, direction })
    if (direction === 'expired') {
      animateTo(progress, 1, 'expand', reduced)
      animateTo(fade, 1, 'expand', reduced, exited)
      return
    }
    // Hors de la pile, quelle que soit sa largeur : la moitié de celle-ci, puis la carte entière.
    const away = width * 1.5
    animateTo(progress, 1, 'expand', reduced)
    animateTo(distance, direction === 'right' ? away : -away, 'expand', reduced, exited)
  })
  const leavingKey = leaving?.key
  const leavingDirection = leaving?.direction
  useEffect(() => {
    if (leavingKey !== undefined && leavingDirection !== undefined) leave({ key: leavingKey, direction: leavingDirection })
  }, [leavingKey, leavingDirection])

  // Une autre carte est dessus : l'ancien mouvement est oublié, sa carte peut revenir dans la pile.
  useEffect(() => {
    card.value = undefined
  }, [card, top])

  const back = timing('expand', reduced ? 0 : undefined)
  const pan = usePanGesture({
    enabled: top !== undefined && !leaving,
    activeOffsetX: [-8, 8],
    failOffsetY: [-16, 16],
    onActivate: () => {
      'worklet'
      card.value = top
      fade.value = 0
    },
    onUpdate: (event) => {
      'worklet'
      distance.value = event.translationX
      progress.value = Math.min(1, Math.abs(event.translationX) / RELEASE_DISTANCE)
    },
    onDeactivate: (event) => {
      'worklet'
      const moved = event.translationX
      const flicked = Math.abs(event.velocityX) >= FLICK_SPEED && Math.abs(moved) >= FLICK_DISTANCE && Math.sign(event.velocityX) === Math.sign(moved)
      if (!event.canceled && top !== undefined && (flicked || Math.abs(moved) >= RELEASE_DISTANCE)) {
        scheduleOnRN(onRelease, { key: top, direction: moved > 0 ? 'right' : 'left' })
        return
      }
      distance.value = withTiming(0, back)
      progress.value = withTiming(0, back)
    },
  })

  return (
    <View style={[STAGE, style]} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <GestureDetector gesture={pan}>
        <View style={CARD_SIZE}>
          {cards.slice(0, DEPTH + 1).map((item, index) => (
            <DeckSlot key={item.key} item={item} index={index} top={top} move={move} labels={labels} />
          ))}
        </View>
      </GestureDetector>
    </View>
  )
}

function DeckSlot({ item, index, top, move: { card, distance, progress, fade }, labels }: { item: DeckCard; index: number; top?: string; move: Move; labels: SwipeDeckProps['labels'] }) {
  const placed = useAnimatedStyle(() => {
    const moving = card.value === top
    if (index === 0) {
      const x = moving ? distance.value : 0
      const gone = moving ? fade.value : 0
      const tilt = Math.max(-EXIT_TILT, Math.min(EXIT_TILT, x / 24))
      return { opacity: 1 - gone, transform: [{ translateX: x }, { rotate: `${tilt}deg` }, { scale: 1 - gone * 0.05 }] }
    }
    // La dernière attend, invisible, d'entrer dans la pile.
    const depth = index - (moving ? progress.value : 0)
    const shown = Math.min(DEPTH - 1, depth)
    return { opacity: Math.min(1, DEPTH - depth), transform: [{ translateY: shown * 12 }, { scale: 1 - shown * 0.05 }] }
  })
  return (
    <Animated.View
      pointerEvents={index === 0 ? 'auto' : 'none'}
      accessibilityElementsHidden={index > 0}
      importantForAccessibility={index > 0 ? 'no-hide-descendants' : 'auto'}
      style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: DEPTH - index, transformOrigin: 'bottom' }, placed]}
    >
      {item.content}
      {index === 0 && (
        <>
          <SideLabel side="left" label={labels.left} top={top} card={card} distance={distance} />
          <SideLabel side="right" label={labels.right} top={top} card={card} distance={distance} />
        </>
      )}
    </Animated.View>
  )
}

/** Ce que fait le côté vers lequel la carte part. */
function SideLabel({ side, label, top, card, distance }: { side: SwipeDirection; label: string; top?: string } & Pick<Move, 'card' | 'distance'>) {
  const { colors, radius } = useTheme()
  const right = side === 'right'
  const shown = useAnimatedStyle(() => {
    const moved = card.value === top ? distance.value : 0
    return { opacity: Math.min(1, Math.max(0, (right ? moved : -moved) / RELEASE_DISTANCE)) }
  })
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          position: 'absolute',
          top: 56,
          paddingHorizontal: tokens.space[5],
          paddingVertical: tokens.space[3],
          borderRadius: radius.full,
          backgroundColor: right ? colors.accent : colors.raised,
        },
        right ? { left: tokens.space[5] } : { right: tokens.space[5] },
        shown,
      ]}
    >
      <Text variant="title2" color={right ? 'onAccent' : 'text'}>
        {label}
      </Text>
    </Animated.View>
  )
}

/** Le gabarit de la pile au chargement : la première carte se pose sans rien déplacer. */
export function SwipeDeckSkeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[STAGE, style]}>
      <Skeleton shape="card" style={[CARD_SIZE, { height: undefined }]} />
    </View>
  )
}
