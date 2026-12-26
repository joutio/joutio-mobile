import type { ReactElement } from 'react'
import { useEffect } from 'react'
import { Platform, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native'
import { GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  cancelAnimation,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'
import { scheduleOnUI } from 'react-native-worklets'
import { animateTo, loop, useReducedMotion } from '../motion'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { useGuardedRefresh } from './guarded-refresh'
import { useOverscrollStretch } from './overscroll-stretch'
import { usePullHaptics } from './pull-haptics'
import { holdLift } from './hero-transform'
import { PULL_THRESHOLD, pullAway, pullRemaining } from './pull-threshold'

export { PULL_THRESHOLD }

/**
 * Geste de tiré pour rafraîchir des écrans, sans contrôle système : aucun inset n'est ajouté au défilement, le contenu
 * revient toujours à sa place. iOS lit le rebond natif (doigt comme pavé tactile) ; Android, qui ne descend pas sous 0,
 * passe par le pan de `useOverscrollStretch`. `offset` reçoit le défilement (négatif au tiré) ; `scrolling` dit que le
 * doigt fait défiler, pour ne pas vibrer au rebond d'un défilement lancé.
 */
export function usePullRefresh(onRefresh?: () => Promise<unknown> | void) {
  const { refreshing, refresh, felt } = useGuardedRefresh(onRefresh)
  const offset = useSharedValue(0)
  const scrolling = useSharedValue(false)
  const release = (distance: number) => {
    if (distance < PULL_THRESHOLD) return
    // Lecture déjà en cours : rien ne viendra relâcher la traction retenue.
    if (refreshing) stretch.settle()
    else refresh()
  }
  const stretch = useOverscrollStretch(offset, release)
  // La lecture est partie (ou finie) : la retenue de `useRefreshHold` prend le relais de la traction.
  const { settle } = stretch
  useEffect(settle, [refreshing, settle])
  // Les valeurs seules : capturer `stretch` entraînerait son geste dans le worklet, qui ne se copie pas.
  const { pull: stretched, dragging: touching } = stretch
  const pull = useDerivedValue(() => Math.max(stretched.value, -offset.value, 0))
  const dragging = useDerivedValue(() => (Platform.OS === 'android' ? touching.value : scrolling.value))
  usePullHaptics(pull, dragging, refreshing || !onRefresh, felt, PULL_THRESHOLD)
  return { refreshing, refresh, offset, scrolling, pull, release, stretch }
}

export interface PullIndicatorProps {
  pull: SharedValue<number>
  refreshing: boolean
  top?: number
  /** Posée en bas (suite d'une liste) au lieu du haut. */
  bottom?: number
  threshold?: number
  /** Défilement de la liste : la pastille s'efface quand le joueur descend dans la page pendant la lecture. */
  scroll?: SharedValue<number>
}

/** Pastille, et marque « j » du logo (`logo-mark.svg`, repère 100) recentrée dans un carré de `MARK` pt. */
const DISC = 40
const MARK = 26
const VIEW = { x: 8, y: 13, size: 80 }
const SCALE = MARK / VIEW.size
const DOT = 14 * SCALE
/** Place du point dans le logo, vue du centre de la pastille. */
const HOME_X = (60 - VIEW.x - VIEW.size / 2) * SCALE
const HOME_Y = (24 - VIEW.y - VIEW.size / 2) * SCALE
const HOME_RADIUS = Math.hypot(HOME_X, HOME_Y)
const HOME_ANGLE = Math.atan2(HOME_Y, HOME_X)
const ORBIT_RADIUS = 15.5
/** Place que le contenu garde pendant la lecture : la pastille et sa marge de part et d'autre. */
const HOLD = DISC + 2 * tokens.space[3]
/** Inclinaison de la marque au début de la traction, en degrés. */
const TILT = 90

/**
 * Pastille Joutio d'une lecture tirée (rafraîchissement, suite d'une liste) : la marque grandit et se redresse avec la
 * traction, son point doré s'allume au seuil, puis tourne autour d'elle jusqu'à la fin de la lecture. Sous mouvement
 * réduit : ni rotation ni orbite, le point clignote.
 */
export function PullIndicator({ pull, refreshing, top = 0, bottom, threshold = PULL_THRESHOLD, scroll }: PullIndicatorProps) {
  const { colors, radius } = useTheme()
  const reduced = useReducedMotion()
  const loading = useSharedValue(0)
  const turn = useSharedValue(0)
  const pop = useSharedValue(1)
  // Taille atteinte quand la lecture part : la pastille la garde pendant que la traction retenue se relâche.
  const kept = useSharedValue(0)
  // Place occupée par le contenu à la fin de la lecture (-1 sinon) : la pastille sort au rythme où il la quitte.
  const leftHold = useSharedValue(-1)

  useEffect(() => {
    // Sous mouvement réduit, la boucle reste lente et ne fait que varier l'opacité du point.
    if (refreshing) {
      leftHold.value = -1
      scheduleOnUI(() => {
        'worklet'
        kept.value = Math.min(1, pull.value / threshold)
      })
      animateTo(loading, 1, 'base', reduced)
      turn.value = 0
      loop(turn, 1, reduced ? 1200 : 900, false, reduced)
      return
    }
    // Fin de lecture : le point achève son tour et la pastille s'efface telle quelle, sans rien rembobiner.
    cancelAnimation(turn)
    kept.value = 0
    if (turn.value > 0) turn.value = withTiming(1, { duration: tokens.motion.exit.duration })
    // Lue sur le thread d'affichage : côté JS, la position du défilement serait en retard.
    scheduleOnUI(() => {
      'worklet'
      leftHold.value = scroll ? Math.max(0, -scroll.value) : -1
    })
    animateTo(loading, 0, 'exit', reduced)
  }, [refreshing, reduced, loading, turn, scroll, leftHold, kept, pull, threshold])

  useAnimatedReaction(
    () => pull.value >= threshold,
    (armed, was) => {
      if (armed && was === false && !reduced) pop.value = withSequence(withTiming(1.35, { duration: 120 }), withTiming(1, { duration: 160 }))
    },
    [threshold, reduced],
  )

  // Une valeur dérivée, pas une fonction : une animation ne suit pas les valeurs lues à travers une fonction capturée,
  // la pastille restait alors affichée après la lecture.
  const amount = useDerivedValue(() => Math.max(loading.value, kept.value, Math.min(1, pull.value / threshold)))
  // Inclinaison de la marque : elle se redresse avec la traction, puis reste droite pendant et après la lecture (la
  // sortie ne rembobine rien). Un quart de tour au plus : au-delà, le « j » ne se lit plus.
  const tilt = useDerivedValue(() => (reduced || loading.value > 0 ? 0 : (Math.min(1, pull.value / threshold) - 1) * TILT))
  const disc = useAnimatedStyle(() => {
    // Au-delà du seuil, la pastille résiste comme un ressort.
    const over = Math.max(0, pull.value / threshold - 1)
    const stretch = over / (1 + over)
    // Pendant la lecture, elle s'efface à mesure que le défilement referme la place retenue, avant que le contenu passe
    // dessous ; à la fin, elle s'efface avec la remontée du contenu. `scroll` est sa position visible.
    let shown = 1
    if (scroll) shown = leftHold.value >= 0 && loading.value > 0 ? pullRemaining(scroll.value, leftHold.value) : 1 - pullAway(scroll.value, loading.value, HOLD)
    return {
      opacity: Math.min(1, amount.value * 1.6) * shown,
      transform: reduced ? [] : [{ translateY: 12 * stretch }, { scale: 0.6 + 0.4 * amount.value + 0.12 * stretch }],
    }
  })
  const mark = useAnimatedStyle(() => ({
    transform: reduced ? [] : [{ rotate: `${tilt.value}deg` }, { scale: 1 - 0.12 * loading.value }],
  }))
  const dot = useAnimatedStyle(() => {
    // `refreshing` arrive avec le rendu, avant que `loading` ne parte : le point ne s'éteint pas entre-temps.
    const lit = refreshing || loading.value > 0 || pull.value >= threshold
    const radiusNow = reduced ? HOME_RADIUS : HOME_RADIUS + (ORBIT_RADIUS - HOME_RADIUS) * loading.value
    // Avant l'orbite, le point suit la rotation de la marque.
    const angle = HOME_ANGLE + (reduced ? 0 : (tilt.value * Math.PI) / 180 + turn.value * 2 * Math.PI)
    return {
      backgroundColor: lit ? colors.accent : colors.muted,
      opacity: reduced && refreshing ? 1 - 0.6 * turn.value : 1,
      transform: [{ translateX: radiusNow * Math.cos(angle) }, { translateY: radiusNow * Math.sin(angle) }, { scale: pop.value }],
    }
  })

  return (
    <View
      pointerEvents="none"
      style={[
        { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 30 },
        bottom === undefined ? { top: top + tokens.space[3] } : { bottom: bottom + tokens.space[3] },
      ]}
    >
      <Animated.View
        accessibilityElementsHidden={!refreshing}
        accessibilityState={{ busy: refreshing }}
        style={[
          { width: DISC, height: DISC, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
          disc,
        ]}
      >
        <Animated.View style={mark}>
          <Svg width={MARK} height={MARK} viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.size} ${VIEW.size}`}>
            <Path d="M60 44V66A18 18 0 0 1 42 84H36" fill="none" stroke={colors.text} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </Animated.View>
        <Animated.View style={[{ position: 'absolute', left: (DISC - DOT) / 2, top: (DISC - DOT) / 2, width: DOT, height: DOT, borderRadius: DOT / 2 }, dot]} />
      </Animated.View>
    </View>
  )
}

/**
 * Contenu retenu pendant la lecture : il reste descendu sous la pastille et ne remonte qu'à la fin, avec elle. La place
 * (`hold`) ne dépend que de la retenue et du défilement, jamais de la traction : reprendre le geste pendant la lecture
 * la laisse immobile, le rebond natif s'y ajoute sans saut, et défiler la referme à mesure (`holdLift`). Les onglets
 * retiennent leur page en natif (patch de la bibliothèque).
 */
export function useRefreshHold(refreshing: boolean, scroll: SharedValue<number>, size = HOLD, pull?: SharedValue<number>) {
  const reduced = useReducedMotion()
  const held = useSharedValue(0)

  useEffect(() => {
    // La retenue part de là où le doigt a laissé la page (Android) : partie de 0, elle remonterait puis redescendrait.
    if (refreshing && pull && size > 0) held.value = Math.min(1, pull.value / size)
    animateTo(held, refreshing ? 1 : 0, refreshing ? 'base' : 'exit', reduced)
  }, [refreshing, reduced, held, pull, size])

  // Android n'a pas de rebond : la traction (`pull`, 0 sur iOS) descend le contenu ici.
  const hold = useDerivedValue(() => Math.max(holdLift(held.value, scroll.value, size), pull?.value ?? 0))
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: hold.value }] }))
  // Position visible du contenu, pour la pastille.
  const shown = useDerivedValue(() => scroll.value - hold.value)
  return { held, hold, shown, style }
}

export interface PullScrollProps {
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void
  onScrollBeginDrag?: () => void
  onScrollEndDrag?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void
  scrollEventThrottle?: number
  alwaysBounceVertical?: boolean
  overScrollMode?: 'never'
}

const distanceOf = (event: NativeSyntheticEvent<NativeScrollEvent>) => -(event.nativeEvent.contentOffset.y + (event.nativeEvent.contentInset?.top ?? 0))

/**
 * Enveloppe d'un défilement (`ScrollView`, `FlashList`) : `children` reçoit les propriétés à poser sur la liste, et
 * les compose avec les siennes. Sans `onRefresh`, rien ne change.
 */
export function PullToRefresh({
  onRefresh,
  top,
  children,
}: {
  onRefresh?: () => Promise<unknown> | void
  top?: number
  children: (props: PullScrollProps) => ReactElement
}) {
  const { refreshing, offset, scrolling, pull, release, stretch } = usePullRefresh(onRefresh)
  const held = useRefreshHold(refreshing, offset, undefined, stretch.pull)
  const props: PullScrollProps = onRefresh
    ? {
        onScroll: (event) => {
          offset.value = -distanceOf(event)
        },
        onScrollBeginDrag: () => {
          scrolling.value = true
        },
        onScrollEndDrag: (event) => {
          scrolling.value = false
          release(distanceOf(event))
        },
        scrollEventThrottle: 16,
        alwaysBounceVertical: true,
        overScrollMode: 'never',
      }
    : {}
  if (!onRefresh) return children(props)
  return (
    // Retenu pendant la lecture, le bas du contenu ne passe pas sur la barre basse.
    <View style={{ flex: 1, overflow: 'hidden' }}>
      <GestureDetector gesture={stretch.pan}>
        <Animated.View style={[{ flex: 1 }, held.style]} collapsable={false}>
          {children(props)}
        </Animated.View>
      </GestureDetector>
      <PullIndicator pull={pull} refreshing={refreshing} top={top} scroll={held.shown} />
    </View>
  )
}
