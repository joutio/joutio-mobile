import { useCallback, useEffect, useRef, useState } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  Easing,
  FadeIn,
  Keyframe,
  ReduceMotion,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import WorldMap from '../../../assets/brand/world-map.svg'
import { useReducedMotion } from '../motion'
import { Avatar } from '../atoms/avatar'
import { Text } from '../atoms/text'
import { alpha } from '../theme/color'
import { useTheme } from '../theme/theme-provider'
import { keyframe } from '../timeline'
import { tokens, type TierCode } from '../tokens.generated'
import { foundLatitude, PIN_CYCLE_MS, PIN_SLOTS, PIN_STAGGER_MS, pickSpot, pickSpots, type MapSpot } from '../lib/map-spots'
import { useT } from '@/lib/i18n'

export interface MapPlayer {
  name: string
  tier?: TierCode
  /** Avatar illustré. Absent : avatar de base, les initiales. */
  src?: string
}

export interface MatchmakingMapProps {
  state?: 'search' | 'found'
  /** Joueurs qui apparaissent pendant la recherche, chacun à un point de terre tiré à chaque apparition. 16 au plus. */
  pins?: readonly MapPlayer[]
  /** Adversaire trouvé : la carte file vers lui, sans revenir en arrière, et s'y arrête. */
  opponent?: MapPlayer & MapSpot & { label?: string }
  /** La carte est arrivée sur l'adversaire : son épingle tombe, l'écran peut le présenter. */
  onArrive?: () => void
  /** Son épingle a fini de rebondir : la scène est posée. */
  onPinned?: () => void
  /** Vitesse : 1 fait le tour de la carte en 90 s. */
  speed?: number
  /** Hauteur de la zone (la carte fait deux fois sa hauteur en largeur). */
  height: number
  width: number
  style?: StyleProp<ViewStyle>
}

const LOOP_MS = 90_000
/** Démarre sur l'Amérique plutôt que sur le Pacifique. */
const START = 0.25

/** Trajet minimal vers l'adversaire, en tours de carte : en deçà, on ne verrait pas la carte partir. */
const MIN_TRAVEL = 0.25
/** Copies de la carte : un tour de défilement, puis un trajet d'un tour et quart au plus. */
const COPIES = [0, 1, 2]

const TRAVEL = Easing.bezier(...tokens.motion.travel.easing.points)

/* `jo-map-drop` du lab : la chute suit la courbe `drop`, chaque rebond monte en freinant et retombe en accélérant. */
const FALL = Easing.bezier(...tokens.motion.drop.easing.points)
const BOUNCE = Easing.bezier(0, 0.55, 0.45, 1)
const dropFrom = (height: number) =>
  new Keyframe({
    0: { transform: [{ translateY: -0.4 * height }] },
    55: { transform: [{ translateY: 0 }], easing: FALL },
    72: { transform: [{ translateY: -18 }], easing: BOUNCE },
    86: { transform: [{ translateY: 0 }], easing: FALL },
    93: { transform: [{ translateY: -5 }], easing: BOUNCE },
    100: { transform: [{ translateY: 0 }], easing: FALL },
  }).duration(tokens.motion.drop.duration)
/** Le nom paraît quand l'épingle a touché sa place. */
const LABEL_IN = FadeIn.delay(tokens.motion.drop.duration * 0.55).duration(tokens.motion.micro.duration)

/**
 * Position à atteindre depuis `from` : l'adversaire au centre, sur la première copie située au moins à `MIN_TRAVEL` dans
 * le sens du défilement. `lap` est la largeur d'un tour.
 */
function travelTarget(from: number, center: number, position: number, lap: number) {
  const target = center - position * lap
  return target - Math.ceil((target - (from - MIN_TRAVEL * lap)) / lap) * lap
}

const longitude = (lon: number) => (lon + 180) / 360
const latitude = (lat: number) => (90 - lat) / 180

interface PinProps {
  player: MapPlayer
  spot: MapSpot
  mapWidth: number
  height: number
  index?: number
  found?: boolean
  /** Fin d'un cycle, épingle invisible : le moment de changer de place. */
  onCycle?: (index: number) => void
  /** Épingle trouvée : la chute est finie. */
  onDropped?: () => void
}

function Pin({ player, spot, mapWidth, height, index = 0, found, onCycle, onDropped }: PinProps) {
  const { colors } = useTheme()
  const reduced = useReducedMotion()
  const cycle = useSharedValue(found || reduced ? 0.5 : 0)

  // Sous mouvement réduit, l'épingle est posée dès son apparition.
  const still = found && reduced
  useEffect(() => {
    if (still) onDropped?.()
  }, [still, onDropped])

  useEffect(() => {
    if (found || reduced) return
    cycle.value = withDelay(
      index * PIN_STAGGER_MS,
      withRepeat(withTiming(1, { duration: PIN_CYCLE_MS, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false),
    )
  }, [cycle, index, found, reduced])

  useAnimatedReaction(
    () => cycle.value,
    (current, previous) => {
      if (onCycle && previous !== null && current < previous) scheduleOnRN(onCycle, index)
    },
    [onCycle, index],
  )

  // `jo-map-pin` : invisible le temps de changer de place (0 → 15 %), surgit (30 %), tient, rétrécit et s'efface (85 → 100 %).
  const pop = useAnimatedStyle(() => {
    const scale = keyframe(cycle.value, [
      [0, 0],
      [0.15, 0],
      [0.3, 1],
      [0.85, 1],
      [1, 0.6],
    ])
    const opacity = keyframe(cycle.value, [
      [0, 0],
      [0.15, 0],
      [0.3, 1],
      [0.85, 1],
      [1, 0],
    ])
    return { opacity, transform: [{ scale }] }
  })

  const body = (
    <Animated.View
      renderToHardwareTextureAndroid
      style={[
        { width: 48, height: 60, transformOrigin: 'bottom' },
        pop,
      ]}
    >
      <View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: 48,
          height: 48,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          borderBottomRightRadius: 24,
          borderBottomLeftRadius: 4,
          transform: [{ rotate: '-45deg' }],
          backgroundColor: player.tier ? tokens.tier[player.tier].hex : colors.accent,
        }}
      />
      <View style={{ position: 'absolute', left: 5, top: 5 }}>
        <Avatar name={player.name} src={player.src} size="md" decorative style={{ width: 38, height: 38 }} />
      </View>
    </Animated.View>
  )

  // La chute porte sur une enveloppe : l'épingle garde sa propre transformation (`pop`).
  return (
    <Animated.View
      entering={
        found && !reduced
          ? dropFrom(height).withCallback((finished) => {
              'worklet'
              if (finished && onDropped) scheduleOnRN(onDropped)
            })
          : undefined
      }
      style={{ position: 'absolute', left: longitude(spot.lon) * mapWidth - 24, top: latitude(spot.lat) * height - 60 }}
    >
      {body}
    </Animated.View>
  )
}

/** Fond de la recherche d'adversaire : défile en recherche, file vers l'adversaire trouvé. */
export function MatchmakingMap({ state = 'search', pins = [], opponent, speed = 3, onArrive, onPinned, height, width, style }: MatchmakingMapProps) {
  const t = useT()
  const { colors, radius } = useTheme()
  const reduced = useReducedMotion()
  const mapWidth = height * 2
  const found = state === 'found' && opponent
  const offset = useSharedValue(-START * mapWidth)
  const lift = useSharedValue(0)
  const [spots, setSpots] = useState(() => pickSpots(PIN_SLOTS))
  const move = useCallback((index: number) => setSpots((current) => current.map((spot, at) => (at === index ? pickSpot(current) : spot))), [])

  // La place seule relance le trajet : l'objet `opponent` change à chaque rendu.
  const target = found ? opponent.lon : undefined
  // Ce dont la carte descend (ou monte) pour montrer un pays trop au nord ou trop au sud.
  const rise = found ? (latitude(foundLatitude(opponent.lat)) - latitude(opponent.lat)) * height : 0
  const [arrived, setArrived] = useState(false)
  if (target === undefined && arrived) setArrived(false)
  const notify = useRef(onArrive)
  useEffect(() => {
    notify.current = onArrive
  })
  const arrive = useCallback(() => {
    setArrived(true)
    notify.current?.()
  }, [])

  useEffect(() => {
    if (target !== undefined) {
      const travel = { duration: reduced ? 0 : tokens.motion.travel.duration, easing: TRAVEL, reduceMotion: ReduceMotion.Never }
      lift.value = withTiming(rise, travel)
      // Depuis l'endroit où le défilement en est, toujours dans son sens.
      offset.value = withTiming(
        travelTarget(offset.value, width / 2, longitude(target), mapWidth),
        travel,
        (finished) => {
          if (finished) scheduleOnRN(arrive)
        },
      )
      return
    }
    lift.value = 0
    if (reduced) return
    const duration = LOOP_MS / speed
    offset.value = -START * mapWidth
    offset.value = withRepeat(
      withTiming(-mapWidth - START * mapWidth, { duration: duration * (1 - START), easing: Easing.linear, reduceMotion: ReduceMotion.Never }),
      -1,
      false,
    )
  }, [target, rise, mapWidth, width, speed, reduced, offset, lift, arrive])

  const strip = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }, { translateY: lift.value }] }))

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={found ? t('ds.opponentFound', { name: opponent.name }) : t('ds.playersMap')}
      style={[{ width, height, overflow: 'hidden', backgroundColor: colors.bg }, style]}
    >
      <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, width: mapWidth * COPIES.length, flexDirection: 'row' }, strip]}>
        {COPIES.map((copy) => (
          <View key={copy} style={{ width: mapWidth, height }}>
            <WorldMap width={mapWidth} height={height} color={colors.mapLand} />
            {found && arrived ? (
              <Pin player={opponent} spot={opponent} mapWidth={mapWidth} height={height} found onDropped={copy === 0 ? onPinned : undefined} />
            ) : (
              pins.slice(0, PIN_SLOTS).map((player, index) => (
                // Les deux copies défilent ensemble : la première seule commande le changement de place.
                <Pin
                  key={player.name}
                  player={player}
                  spot={spots[index]!}
                  mapWidth={mapWidth}
                  height={height}
                  index={index}
                  onCycle={copy === 0 ? move : undefined}
                />
              ))
            )}
          </View>
        ))}
      </Animated.View>
      {/* Bords fondus vers le fond (masque radial du lab). Le départ est le fond transparent, pas `transparent` (noir), qui cernait la carte d'un halo sombre en thème clair. */}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            experimental_backgroundImage: `radial-gradient(ellipse at center, ${alpha(colors.bg, 0)} 35%, ${alpha(colors.bg, 0.1)} 50%, ${alpha(colors.bg, 0.4)} 68%, ${alpha(colors.bg, 0.75)} 86%, ${colors.bg} 100%)`,
          },
        ]}
      />
      {found && arrived && opponent.label && (
        <Animated.View
          entering={reduced ? undefined : LABEL_IN}
          pointerEvents="none"
          style={{ position: 'absolute', left: 0, right: 0, top: latitude(foundLatitude(opponent.lat)) * height + tokens.space[3], alignItems: 'center' }}
        >
          <View style={{ paddingHorizontal: tokens.space[3], paddingVertical: tokens.space[1], borderRadius: radius.sm, backgroundColor: colors.text }}>
            <Text variant="caption" weight="600" color="bg">
              {opponent.label}
            </Text>
          </View>
        </Animated.View>
      )}
    </View>
  )
}
