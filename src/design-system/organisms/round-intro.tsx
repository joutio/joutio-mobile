import { useEffect, type ReactNode } from 'react'
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated'
import { LightningIcon } from '../icons'
import { useReducedMotion } from '../motion'
import { Text } from '../atoms/text'
import { TopicChip } from '../molecules/topic-chip'
import { useTheme } from '../theme/theme-provider'
import { useCovered } from './intro-stage'
import { keyframe, SHUTTER, useTimeline } from '../timeline'
import { tokens, type CategoryCode } from '../tokens.generated'
import { RoundDots, type RoundResult } from '../atoms/round-dots'
import { useT } from '@/lib/i18n'

export interface RoundIntroProps {
  round: number
  total: number
  topic: string
  category: CategoryCode
  results: readonly RoundResult[]
  /** Manche à points doublés. */
  bonus?: boolean
  animated?: boolean
  duration?: number
  elapsedMs?: number
  /** L'écran est couvert : le moment de changer ce qui est dessous. */
  onCovered?: () => void
  onComplete?: () => void
}

/** Le bandeau est en travers de l'écran, à cette part de la séquence (`jo-round-cover` du lab). */
const COVERED = 0.14
/** Part de la course du volet que suit l'écran en dessous. */
const PARALLAX = 0.3

/**
 * Volet horizontal (`jo-round-veil` du lab) : le contenu se découvre depuis la gauche entre `from` et `to`, puis se
 * recouvre depuis la gauche entre `out` et `end`. Deux fenêtres à `overflow` masqué, chacune contrebalancée : `transform`
 * seulement.
 */
function Wipe({ t, from, to, out, end, children }: { t: SharedValue<number>; from: number; to: number; out: number; end: number; children: ReactNode }) {
  const { width } = useWindowDimensions()
  const opened = useDerivedValue(() =>
    keyframe(t.value, [
      [from, 0, SHUTTER],
      [to, 1],
    ]),
  )
  const closed = useDerivedValue(() =>
    keyframe(t.value, [
      [out, 0, SHUTTER],
      [end, 1],
    ]),
  )
  const right = useAnimatedStyle(() => ({ transform: [{ translateX: (opened.value - 1) * width }] }))
  const rightBack = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - opened.value) * width }] }))
  const left = useAnimatedStyle(() => ({ transform: [{ translateX: closed.value * width }] }))
  const leftBack = useAnimatedStyle(() => ({ transform: [{ translateX: -closed.value * width }] }))
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, right]}>
      <Animated.View style={[StyleSheet.absoluteFill, rightBack]}>
        <Animated.View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, left]}>
          <Animated.View style={[StyleSheet.absoluteFill, leftBack]}>{children}</Animated.View>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  )
}

/** Annonce plein écran d'une manche. */
export function RoundIntro({
  round,
  total,
  topic,
  category,
  results,
  bonus = false,
  animated = false,
  duration = 2400,
  elapsedMs,
  onCovered,
  onComplete,
}: RoundIntroProps) {
  const tr = useT()
  const { colors, radius } = useTheme()
  const reduced = useReducedMotion()
  const t = useTimeline({ duration, elapsedMs, animated: animated && !reduced, held: 0.5, onComplete })
  useCovered(t, COVERED, onCovered)

  return (
    <View
      accessible
      accessibilityLabel={`Manche ${round} sur ${total}${bonus ? ', question bonus, points doublés' : ''}`}
      style={[StyleSheet.absoluteFill, { justifyContent: 'center' }]}
    >
      {/* Un seul volet : le bandeau, le sujet et les points sont posés sur le fond, immobiles, et passent avec lui. */}
      <Wipe t={t} from={0} to={0.12} out={0.86} end={1}>
        <View style={[StyleSheet.absoluteFill, { justifyContent: 'center', backgroundColor: colors.bg }]}>
          <View style={{ alignItems: 'center', paddingHorizontal: tokens.space[5], paddingBottom: tokens.space[6] }}>
            <TopicChip topic={topic} category={category} />
          </View>
          <View style={{ height: 136 }}>
            <View style={[StyleSheet.absoluteFill, { justifyContent: 'center', backgroundColor: colors.accent }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: tokens.space[5] }}>
                <View>
                  {/* Une marge pour le dernier chiffre, que le crénage négatif couperait. Taille fixe : le bandeau l'est. */}
                  <Text
                    variant="numericGiant"
                    color="onAccent"
                    maxFontSizeMultiplier={1}
                    style={{ paddingHorizontal: tokens.space[2], marginHorizontal: -tokens.space[2] }}
                  >
                    {round}
                  </Text>
                </View>
                <View>
                  <Text variant="title2" weight="700" color="onAccent">
                    {tr('ds.round')}
                  </Text>
                  <Text variant="callout" weight="600" color="onAccent" style={{ opacity: 0.7 }}>
                    de {total}
                  </Text>
                </View>
              </View>
            </View>
          </View>
          <View style={{ alignItems: 'center', gap: tokens.space[4], paddingTop: tokens.space[6] }}>
            <RoundDots results={results} size={12} />
            {/* Place réservée : le bandeau ne bouge pas d'une manche normale à la manche bonus. */}
            <View style={{ height: 32 }}>
              {bonus && (
                <View
                  style={{
                    height: 32,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: tokens.space[3],
                    paddingHorizontal: tokens.space[5],
                    borderRadius: radius.full,
                    borderWidth: 1,
                    borderColor: colors.accent,
                    backgroundColor: colors.warm,
                  }}
                >
                  <LightningIcon size={16} weight="fill" color={colors.accentInk} />
                  <Text variant="callout" weight="700" color="accentInk">
                    {tr('ds.bonusQuestion')}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>
      </Wipe>
    </View>
  )
}

export interface RoundUnderProps {
  /** L'annonce de manche passe par-dessus. */
  playing: boolean
  duration?: number
  elapsedMs?: number
  style?: StyleProp<ViewStyle>
  children: ReactNode
}

/** L'écran sous `RoundIntro` : il suit le volet en parallaxe, sans être remonté. Mêmes `duration` et `elapsedMs`. */
export function RoundUnder({ playing, duration = 2400, elapsedMs = 0, style, children }: RoundUnderProps) {
  const { width } = useWindowDimensions()
  const reduced = useReducedMotion()
  const t = useSharedValue(0)

  useEffect(() => {
    if (!playing || reduced) {
      t.value = 0
      return
    }
    t.value = Math.min(1, Math.max(0, elapsedMs / duration))
    t.value = withTiming(1, { duration: Math.max(0, duration - elapsedMs), easing: Easing.linear, reduceMotion: ReduceMotion.Never })
    // Une course par annonce : le temps écoulé ne compte qu'à son début.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, reduced])

  const shifted = useAnimatedStyle(() => ({
    transform: [
      {
        translateX:
          width *
          keyframe(t.value, [
            [0, 0, SHUTTER],
            [0.12, PARALLAX],
            [0.49, PARALLAX, SHUTTER],
            [0.5, -PARALLAX],
            [0.86, -PARALLAX, SHUTTER],
            [1, 0],
          ]),
      },
    ],
  }))
  return <Animated.View style={[style, shifted]}>{children}</Animated.View>
}
