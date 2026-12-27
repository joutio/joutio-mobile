import { StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { useAnimatedStyle, useDerivedValue } from 'react-native-reanimated'
import { LightningIcon } from '../icons'
import { useReducedMotion } from '../motion'
import { Text } from '../atoms/text'
import { TopicChip } from '../molecules/topic-chip'
import { useTheme } from '../theme/theme-provider'
import { keyframe, useTimeline } from '../timeline'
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
  onComplete?: () => void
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
  duration = 1900,
  elapsedMs,
  onComplete,
}: RoundIntroProps) {
  const tr = useT()
  const { colors, radius } = useTheme()
  const reduced = useReducedMotion()
  const { width } = useWindowDimensions()
  const t = useTimeline({ duration, elapsedMs, animated: animated && !reduced, held: 0.5, onComplete })

  // Bandeau : s'ouvre depuis la gauche, tient, se referme vers la droite, en découvrant puis recouvrant son contenu
  // (`clip-path: inset` du lab). Deux fenêtres à `overflow` masqué, chacune contrebalancée : `transform` seulement.
  const opened = useDerivedValue(() =>
    keyframe(t.value, [
      [0, 0],
      [0.14, 1],
    ]),
  )
  const closed = useDerivedValue(() =>
    keyframe(t.value, [
      [0.82, 0],
      [0.96, 1],
    ]),
  )
  const right = useAnimatedStyle(() => ({ transform: [{ translateX: (opened.value - 1) * width }] }))
  const rightBack = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - opened.value) * width }] }))
  const left = useAnimatedStyle(() => ({ transform: [{ translateX: closed.value * width }] }))
  const leftBack = useAnimatedStyle(() => ({ transform: [{ translateX: -closed.value * width }] }))
  const number = useAnimatedStyle(() => ({
    opacity: keyframe(t.value, [
      [0.06, 0],
      [0.2, 1],
      [0.8, 1],
      [0.92, 0],
    ]),
    transform: [
      {
        translateX: keyframe(t.value, [
          [0.06, -48],
          [0.2, 0],
          [0.8, 0],
          [0.92, 48],
        ]),
      },
    ],
  }))
  const word = useAnimatedStyle(() => ({
    opacity: keyframe(t.value, [
      [0.1, 0],
      [0.24, 1],
      [0.78, 1],
      [0.9, 0],
    ]),
    transform: [
      {
        translateX: keyframe(t.value, [
          [0.1, -32],
          [0.24, 0],
          [0.78, 0],
          [0.9, 32],
        ]),
      },
    ],
  }))
  const rise = useAnimatedStyle(() => ({
    opacity: keyframe(t.value, [
      [0.12, 0],
      [0.24, 1],
      [0.8, 1],
      [0.9, 0],
    ]),
    transform: [
      {
        translateY: keyframe(t.value, [
          [0.12, 8],
          [0.24, 0],
          [0.8, 0],
          [0.9, -8],
        ]),
      },
    ],
  }))

  return (
    <View
      accessible
      accessibilityLabel={`Manche ${round} sur ${total}${bonus ? ', question bonus, points doublés' : ''}`}
      style={[StyleSheet.absoluteFill, { justifyContent: 'center', gap: tokens.space[6], backgroundColor: colors.bg }]}
    >
      <Animated.View style={[{ alignItems: 'center', paddingHorizontal: tokens.space[5] }, rise]}>
        <TopicChip topic={topic} category={category} />
      </Animated.View>
      <View style={{ height: 136 }}>
        <Animated.View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, right]}>
          <Animated.View style={[StyleSheet.absoluteFill, rightBack]}>
            <Animated.View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, left]}>
              <Animated.View style={[StyleSheet.absoluteFill, { justifyContent: 'center', backgroundColor: colors.accent }, leftBack]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: tokens.space[5] }}>
                  <Animated.View style={number}>
                    {/* Une marge pour le dernier chiffre, que le crénage négatif couperait. Taille fixe : le bandeau l'est. */}
                    <Text
                      variant="numericGiant"
                      color="onAccent"
                      maxFontSizeMultiplier={1}
                      style={{ paddingHorizontal: tokens.space[2], marginHorizontal: -tokens.space[2] }}
                    >
                      {round}
                    </Text>
                  </Animated.View>
                  <Animated.View style={word}>
                    <Text variant="title2" weight="700" color="onAccent">
                      {tr('ds.round')}
                    </Text>
                    <Text variant="callout" weight="600" color="onAccent" style={{ opacity: 0.7 }}>
                      de {total}
                    </Text>
                  </Animated.View>
                </View>
              </Animated.View>
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </View>
      <Animated.View style={[{ alignItems: 'center', gap: tokens.space[4] }, rise]}>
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
  )
}
