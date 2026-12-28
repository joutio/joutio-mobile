import type { ReactNode } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated'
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

/**
 * Volet horizontal (`clip-path: inset` du lab) : le contenu se découvre depuis la gauche entre `from` et `to`, puis se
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

  // Le sujet et les points sortent du bandeau une fois ouvert ; il attend qu'ils y soient rentrés pour partir. Part
  // cachée de chaque bloc : 1 dans le bandeau, 0 à sa place.
  const hidden = useDerivedValue(() =>
    keyframe(t.value, [
      [0.11, 1, SHUTTER],
      [0.28, 0],
      [0.58, 0, SHUTTER],
      [0.74, 1],
    ]),
  )
  const aboveHeight = useSharedValue(0)
  const belowHeight = useSharedValue(0)
  // Tant que la hauteur n'est pas mesurée, le bloc n'est pas montré : il paraîtrait une image à sa place finale.
  const above = useAnimatedStyle(() => ({
    opacity: aboveHeight.value === 0 ? 0 : 1,
    transform: [{ translateY: hidden.value * (aboveHeight.value + tokens.space[6]) }],
  }))
  const below = useAnimatedStyle(() => ({
    opacity: belowHeight.value === 0 ? 0 : 1,
    transform: [{ translateY: -hidden.value * (belowHeight.value + tokens.space[6]) }],
  }))

  return (
    <View
      accessible
      accessibilityLabel={`Manche ${round} sur ${total}${bonus ? ', question bonus, points doublés' : ''}`}
      style={[StyleSheet.absoluteFill, { justifyContent: 'center' }]}
    >
      {/* Le fond précède le bandeau à l'entrée et le suit à la sortie. */}
      <Wipe t={t} from={0} to={0.12} out={0.86} end={1}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]} />
      </Wipe>
      {/* La boîte s'arrête au bord du bandeau : le sujet en sort par le haut et y rentre. */}
      <View style={{ overflow: 'hidden', paddingBottom: tokens.space[6] }}>
        <Animated.View
          onLayout={(event) => {
            aboveHeight.value = event.nativeEvent.layout.height
          }}
          style={[{ alignItems: 'center', paddingHorizontal: tokens.space[5] }, above]}
        >
          <TopicChip topic={topic} category={category} />
        </Animated.View>
      </View>
      <View style={{ height: 136 }}>
        <Wipe t={t} from={0.02} to={0.14} out={0.83} end={0.97}>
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
        </Wipe>
      </View>
      {/* Même chose sous le bandeau, pour les points et le bonus. */}
      <View style={{ overflow: 'hidden', paddingTop: tokens.space[6] }}>
        <Animated.View
          onLayout={(event) => {
            belowHeight.value = event.nativeEvent.layout.height
          }}
          style={[{ alignItems: 'center', gap: tokens.space[4] }, below]}
        >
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
        </Animated.View>
      </View>
    </View>
  )
}
