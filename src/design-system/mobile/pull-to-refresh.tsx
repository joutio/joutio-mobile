import { requireNativeViewManager } from 'expo-modules-core'
import { useEffect, useRef, type ReactElement } from 'react'
import { View, type ViewProps } from 'react-native'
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
import { haptic, type HapticName } from '../haptics'
import { PULL_HAPTIC_MARKS, PULL_HAPTIC_REST, pullHapticStep, type PullTick } from './pull-haptic-step'
import { usePullHaptics } from './pull-haptics'
import { holdLift } from './hero-transform'
import { PULL_THRESHOLD, pullAway, pullRemaining } from './pull-threshold'

export { PULL_THRESHOLD }

interface NativeProps extends ViewProps {
  refreshing: boolean
  reducedMotion: boolean
  threshold: number
  pillTop: number
  hold?: number
  heroHeight?: number
  marks: number[]
  baseDuration: number
  exitDuration: number
  surfaceColor: string
  borderColor: string
  textColor: string
  accentColor: string
  mutedColor: string
  onPullRefresh: () => void
  onPullMark: (event: { nativeEvent: { progress: number } }) => void
}

const NativeRefresh = requireNativeViewManager<NativeProps>('JoutioRefresh')

const NAMES: Record<PullTick, HapticName> = { selection: 'selection', light: 'light', medium: 'medium', armed: 'heavy', disarm: 'selection' }

/**
 * Tiré iOS des écrans à en-tête image (`ParallaxScreen`), sans contrôle système : il lit le rebond natif d'iOS (doigt comme
 * pavé tactile), dont le zoom de l'image a besoin ; aucun geste JS n'est posé sur la liste. `offset` reçoit le
 * défilement (négatif au tiré) ; `scrolling` dit que le doigt fait défiler, pour ne pas vibrer au rebond d'un
 * défilement lancé. Android et les autres écrans passent par `PullToRefresh`.
 */
export function usePullRefresh(onRefresh?: () => Promise<unknown> | void) {
  const { refreshing, refresh, felt } = useGuardedRefresh(onRefresh)
  const offset = useSharedValue(0)
  const scrolling = useSharedValue(false)
  const release = (distance: number) => {
    if (distance >= PULL_THRESHOLD) refresh()
  }
  const pull = useDerivedValue(() => Math.max(-offset.value, 0))
  usePullHaptics(pull, scrolling, refreshing || !onRefresh, felt, PULL_THRESHOLD)
  return { refreshing, refresh, offset, scrolling, pull, release }
}

export interface PullIndicatorProps {
  pull: SharedValue<number>
  refreshing: boolean
  top?: number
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
 * Pastille Joutio d'un rafraîchissement tiré hors du module natif (onglets, image d'en-tête sur iOS) : la marque grandit et se redresse avec la
 * traction, son point doré s'allume au seuil, puis tourne autour d'elle jusqu'à la fin de la lecture. Sous mouvement
 * réduit : ni rotation ni orbite, le point clignote.
 */
export function PullIndicator({ pull, refreshing, top = 0, scroll }: PullIndicatorProps) {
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
        kept.value = Math.min(1, pull.value / PULL_THRESHOLD)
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
  }, [refreshing, reduced, loading, turn, scroll, leftHold, kept, pull])

  useAnimatedReaction(
    () => pull.value >= PULL_THRESHOLD,
    (armed, was) => {
      if (armed && was === false && !reduced) pop.value = withSequence(withTiming(1.35, { duration: 120 }), withTiming(1, { duration: 160 }))
    },
    [reduced],
  )

  // Une valeur dérivée, pas une fonction : une animation ne suit pas les valeurs lues à travers une fonction capturée,
  // la pastille restait alors affichée après la lecture.
  const amount = useDerivedValue(() => Math.max(loading.value, kept.value, Math.min(1, pull.value / PULL_THRESHOLD)))
  // Inclinaison de la marque : elle se redresse avec la traction, puis reste droite pendant et après la lecture (la
  // sortie ne rembobine rien). Un quart de tour au plus : au-delà, le « j » ne se lit plus.
  const tilt = useDerivedValue(() => (reduced || loading.value > 0 ? 0 : (Math.min(1, pull.value / PULL_THRESHOLD) - 1) * TILT))
  const disc = useAnimatedStyle(() => {
    // Au-delà du seuil, la pastille résiste comme un ressort.
    const over = Math.max(0, pull.value / PULL_THRESHOLD - 1)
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
    const lit = refreshing || loading.value > 0 || pull.value >= PULL_THRESHOLD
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
    <View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 30 }, { top: top + tokens.space[3] }]}>
      <Animated.View
        accessibilityElementsHidden={!refreshing}
        accessibilityState={{ busy: refreshing }}
        style={[
          {
            width: DISC,
            height: DISC,
            borderRadius: radius.full,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
          },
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
export function useRefreshHold(refreshing: boolean, scroll: SharedValue<number>, size = HOLD) {
  const reduced = useReducedMotion()
  const held = useSharedValue(0)

  useEffect(() => {
    animateTo(held, refreshing ? 1 : 0, refreshing ? 'base' : 'exit', reduced)
  }, [refreshing, reduced, held])

  const hold = useDerivedValue(() => holdLift(held.value, scroll.value, size))
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: hold.value }] }))
  // Position visible du contenu, pour la pastille.
  const shown = useDerivedValue(() => scroll.value - hold.value)
  return { held, hold, shown, style }
}

export interface PullScrollProps {
  nestedScrollEnabled?: boolean
  alwaysBounceVertical?: boolean
  overScrollMode?: 'never'
}

const SCROLL_PROPS: PullScrollProps = { nestedScrollEnabled: true, alwaysBounceVertical: true, overScrollMode: 'never' }

interface PullToRefreshProps {
  onRefresh?: () => Promise<unknown> | void
  top?: number
  /** Image d'en-tête au-dessus du contenu (Android) : hauteur et place que son zoom sait couvrir. */
  hero?: { height: number; hold: number }
  children: (props: PullScrollProps) => ReactElement
}

/**
 * Tiré pour rafraîchir d'un défilement (`ScrollView`, `FlashList`), natif (`modules/joutio-refresh`) : geste, retenue
 * et pastille sont faits par le système, JS ne reçoit que le relâcher et les crans de vibration. `children` pose les
 * propriétés reçues sur sa liste. Sans `onRefresh`, rien ne change.
 */
export function PullToRefresh({ onRefresh, top, hero, children }: PullToRefreshProps) {
  if (!onRefresh) return children({})
  return (
    <NativePull onRefresh={onRefresh} top={top} hero={hero}>
      {children}
    </NativePull>
  )
}

function NativePull({ onRefresh, top = 0, hero, children }: PullToRefreshProps & { onRefresh: () => Promise<unknown> | void }) {
  const { colors } = useTheme()
  const reducedMotion = useReducedMotion()
  const { refreshing, refresh, felt } = useGuardedRefresh(onRefresh)
  const state = useRef(PULL_HAPTIC_REST)

  return (
    <NativeRefresh
      style={{ flex: 1 }}
      refreshing={refreshing}
      reducedMotion={reducedMotion}
      threshold={PULL_THRESHOLD}
      pillTop={top}
      hold={hero?.hold}
      heroHeight={hero?.height}
      marks={PULL_HAPTIC_MARKS}
      baseDuration={tokens.motion.base.duration}
      exitDuration={tokens.motion.exit.duration}
      surfaceColor={colors.surface}
      borderColor={colors.border}
      textColor={colors.text}
      accentColor={colors.accent}
      mutedColor={colors.muted}
      onPullRefresh={() => {
        refresh()
      }}
      onPullMark={(event) => {
        // Relâcher : rien à faire vibrer, la montée repart de zéro.
        if (event.nativeEvent.progress < 0) {
          state.current = PULL_HAPTIC_REST
          return
        }
        const next = pullHapticStep(state.current, event.nativeEvent.progress)
        state.current = next.state
        if (!next.tick) return
        if (next.tick === 'armed') felt.current = true
        if (next.tick === 'disarm') felt.current = false
        haptic(NAMES[next.tick])
      }}
    >
      {children(SCROLL_PROPS)}
    </NativeRefresh>
  )
}
