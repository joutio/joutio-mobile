import { useEffect, useRef, useState, type ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  cancelAnimation,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
  type WithTimingConfig,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { ClockIcon, LightningIcon, UserPlusIcon } from '../icons'
import { timing, useReducedMotion } from '../motion'
import { BubbleSlot } from '../molecules/bubble-slot'
import { PlayerName } from '../molecules/player-name'
import { Avatar } from '../atoms/avatar'
import { Text } from '../atoms/text'
import { useTheme } from '../theme/theme-provider'
import { tokens, type TierCode } from '../tokens.generated'
import { useT } from '@/lib/i18n'

export interface RoomPlayer {
  name: string
  premium?: boolean
  tier?: TierCode
  src?: string
  /** État sous le nom ; « Dans le salon » (présent) ou « Pas encore là » (absent) par défaut. */
  status?: string
  /** Pas encore arrivé : avatar estompé, horloge, état en gris. */
  away?: boolean
  /** `SpeechBubble` posée au-dessus de l'avatar, sans rien décaler. */
  bubble?: ReactNode
}

export interface RoomPlayersProps {
  me: RoomPlayer
  /** Absent : place libre (salon partagé sans second joueur). */
  opponent?: RoomPlayer
  /** Les deux joueurs sont là et l'arrivée du dernier est finie. Rien s'ils l'étaient déjà au montage. */
  onReady?: () => void
  style?: StyleProp<ViewStyle>
}

const { celebration, expand, shutter } = tokens.motion

/** Un joueur glisse depuis son côté (`jo-seat-in`, `jo-seat-leave` du lab) ; son nom suit son arrivée. */
const SEAT_SHIFT = 40
const SEAT_IN = timing('travel', celebration.duration)
const SEAT_OUT = timing('travel', shutter.duration)
const NAME_DELAY = 450
const FADE = timing('micro', expand.duration)
const PRESENCE = timing('base')
/** L'éclair s'allume une fois tout posé : plus tard derrière un joueur qui glisse que derrière une estompe levée. */
const SPARK = timing('celebration', expand.duration)
const SPARK_DELAY = 400
const SPARK_DELAY_LATE = 700

/** Joue `value` jusqu'à `target` ; sans mouvement, tout est posé aussitôt. `done` est appelé dans les deux cas. */
function play(value: SharedValue<number>, target: number, config: WithTimingConfig, reduced: boolean, delay = 0, done?: () => void) {
  if (reduced) {
    cancelAnimation(value)
    value.value = target
    done?.()
    return
  }
  value.value = withDelay(
    delay,
    withTiming(target, config, (finished) => {
      if (finished && done) scheduleOnRN(done)
    }),
    ReduceMotion.Never,
  )
}

interface SeatProps {
  player: RoomPlayer
  side: 'me' | 'opponent'
  enters?: boolean
  leaving?: boolean
  /** Il a libéré sa place, et il est sorti. */
  onLeft?: () => void
}

function Seat({ player, side, enters = false, leaving = false, onLeft }: SeatProps) {
  const t = useT()
  const { colors, radius } = useTheme()
  const reduced = useReducedMotion()
  const away = player.away ?? false
  // Parti après être venu : on le dit, au lieu de « Pas encore là ».
  const [came, setCame] = useState(!away)
  if (!away && !came) setCame(true)

  const seat = useSharedValue(enters ? 0 : 1)
  const label = useSharedValue(enters ? 0 : 1)
  const presence = useSharedValue(away ? 0 : 1)
  const left = useRef(onLeft)
  useEffect(() => {
    left.current = onLeft
  })
  useEffect(() => {
    if (leaving) {
      play(label, 0, FADE, reduced)
      play(seat, 0, SEAT_OUT, reduced, 0, () => left.current?.())
    } else {
      play(seat, 1, SEAT_IN, reduced)
      play(label, 1, FADE, reduced, NAME_DELAY)
    }
  }, [seat, label, leaving, reduced])
  useEffect(() => play(presence, away ? 0 : 1, PRESENCE, reduced), [presence, away, reduced])

  const seatStyle = useAnimatedStyle(() => ({ opacity: seat.value, transform: [{ translateX: SEAT_SHIFT * (1 - seat.value) }] }))
  const labelStyle = useAnimatedStyle(() => ({ opacity: label.value }))
  const presenceStyle = useAnimatedStyle(() => ({ opacity: 0.45 + 0.55 * presence.value }))
  const hereStyle = useAnimatedStyle(() => ({ opacity: presence.value }))
  const badge = { borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' } as const

  return (
    <View style={{ minWidth: 0, alignItems: 'center', gap: tokens.space[3] }}>
      <Animated.View style={seatStyle}>
        <Animated.View style={presenceStyle}>
          <Avatar name={player.name} src={player.src} tier={player.tier} size="xxl" decorative />
          {/* Présence (2026-11-07, comme joutio-web) : éclair vert une fois arrivé, horloge tant qu'il manque. */}
          <View
            style={[
              badge,
              { position: 'absolute', right: 0, bottom: 0, width: 28, height: 28, borderWidth: 3, borderColor: colors.bg, backgroundColor: colors.raised },
            ]}
          >
            <ClockIcon size={14} weight="bold" color={colors.muted} />
            <Animated.View style={[StyleSheet.absoluteFill, badge, { backgroundColor: colors.correct }, hereStyle]}>
              <LightningIcon size={14} weight="fill" color={colors.bg} />
            </Animated.View>
          </View>
        </Animated.View>
        {player.bubble && <BubbleSlot side={side}>{player.bubble}</BubbleSlot>}
      </Animated.View>
      <Animated.View style={[{ maxWidth: '100%', alignItems: 'center', gap: tokens.space[3] }, labelStyle]}>
        <PlayerName name={player.name} premium={player.premium} justify="center" />
        <Text variant="caption" weight="600" color={away ? 'muted' : 'correct'} align="center" accessibilityLiveRegion="polite">
          {player.status ?? (away ? t(came ? 'room.leftRoom' : 'ds.notHereYet') : t('room.inRoom'))}
        </Text>
      </Animated.View>
    </View>
  )
}

/** Place libre ; `leaves` : elle s'efface sous le joueur qui la prend ; `returns` : elle reparaît quand il la libère. */
function EmptySeat({ leaves, returns }: { leaves: boolean; returns: boolean }) {
  const t = useT()
  const { colors, radius } = useTheme()
  const reduced = useReducedMotion()
  const shown = useSharedValue(returns ? 0 : 1)
  // Elle finit de reparaître avec la sortie du joueur.
  const delay = useRef(returns ? shutter.duration - expand.duration : 0).current
  useEffect(() => play(shown, leaves ? 0 : 1, FADE, reduced, leaves ? 0 : delay), [shown, leaves, delay, reduced])
  const style = useAnimatedStyle(() => ({ opacity: shown.value }))
  return (
    <Animated.View
      accessibilityElementsHidden={leaves}
      importantForAccessibility={leaves ? 'no-hide-descendants' : 'auto'}
      style={[{ minWidth: 0, alignItems: 'center', gap: tokens.space[3] }, (leaves || returns) && { position: 'absolute', top: 0, left: 0, right: 0 }, style]}
    >
      <View
        style={{
          width: 88,
          height: 88,
          borderRadius: radius.full,
          borderWidth: 2,
          borderStyle: 'dashed',
          borderColor: colors.border,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <UserPlusIcon size={30} color={colors.muted} />
      </View>
      <Text variant="headline" color="muted">
        {t('ds.waiting')}
      </Text>
      <Text variant="caption" color="muted" align="center">
        {t('ds.startsWithTwo')}
      </Text>
    </Animated.View>
  )
}

/**
 * Face-à-face du salon : présence de chacun, place encore libre, éclair vert quand les deux sont là. Un joueur qui arrive
 * prend la place libre en glissant depuis son côté, ou perd son estompe s'il était connu ; l'éclair central s'allume en dernier.
 * Un départ joue l'inverse : il s'estompe s'il garde sa place, ou ressort par son côté s'il la libère ; l'éclair s'éteint aussitôt.
 */
export function RoomPlayers({ me, opponent, onReady, style }: RoomPlayersProps) {
  const t = useT()
  const { colors, radius } = useTheme()
  const reduced = useReducedMotion()
  const ready = Boolean(opponent) && !me.away && !opponent?.away
  // Déjà là au montage : rien ne se joue.
  const [settled, setSettled] = useState(ready)
  if (!ready && settled) setSettled(false)
  const [seated, setSeated] = useState(Boolean(opponent))
  const [last, setLast] = useState(opponent)
  if (opponent && opponent !== last) setLast(opponent)
  const leaving = !opponent && seated
  const enters = Boolean(opponent) && !seated
  const shown = opponent ?? (leaving ? last : undefined)

  const spark = useSharedValue(ready ? 1 : 0)
  const lit = useRef(onReady)
  useEffect(() => {
    lit.current = onReady
  })
  useEffect(() => {
    if (!ready) return play(spark, 0, FADE, reduced)
    if (settled) return
    play(spark, 1, SPARK, reduced, enters ? SPARK_DELAY_LATE : SPARK_DELAY, () => {
      setSettled(true)
      setSeated(true)
      lit.current?.()
    })
  }, [spark, ready, settled, enters, reduced])
  const sparkStyle = useAnimatedStyle(() => ({ opacity: spark.value, transform: [{ scale: 0.4 + 0.6 * spark.value }] }))

  return (
    <View accessibilityLabel={ready ? t('room.bothHere') : undefined} style={[{ flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[3] }, style]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Seat player={me} side="me" />
      </View>
      <View
        style={{
          marginTop: 30,
          width: 28,
          height: 28,
          borderRadius: radius.full,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.raised,
        }}
      >
        <LightningIcon size={14} weight="fill" color={colors.muted} />
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.correct },
            sparkStyle,
          ]}
        >
          <LightningIcon size={14} weight="fill" color={colors.bg} />
        </Animated.View>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        {(!opponent || enters) && <EmptySeat leaves={enters} returns={leaving} />}
        {shown && (
          <Seat player={leaving ? { ...shown, bubble: undefined } : shown} side="opponent" enters={enters} leaving={leaving} onLeft={() => setSeated(false)} />
        )}
      </View>
    </View>
  )
}
