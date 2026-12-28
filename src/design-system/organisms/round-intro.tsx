import { StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated'
import { LightningIcon } from '../icons'
import { useReducedMotion } from '../motion'
import { Text } from '../atoms/text'
import { TopicChip } from '../molecules/topic-chip'
import { useTheme } from '../theme/theme-provider'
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
  duration = 2400,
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
      [0.11, 1],
    ]),
  )
  const closed = useDerivedValue(() =>
    keyframe(t.value, [
      [0.83, 0],
      [0.97, 1],
    ]),
  )
  const right = useAnimatedStyle(() => ({ transform: [{ translateX: (opened.value - 1) * width }] }))
  const rightBack = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - opened.value) * width }] }))
  const left = useAnimatedStyle(() => ({ transform: [{ translateX: closed.value * width }] }))
  const leftBack = useAnimatedStyle(() => ({ transform: [{ translateX: -closed.value * width }] }))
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
      style={[StyleSheet.absoluteFill, { justifyContent: 'center', backgroundColor: colors.bg }]}
    >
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
        <Animated.View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, right]}>
          <Animated.View style={[StyleSheet.absoluteFill, rightBack]}>
            <Animated.View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, left]}>
              <Animated.View style={[StyleSheet.absoluteFill, { justifyContent: 'center', backgroundColor: colors.accent }, leftBack]}>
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
              </Animated.View>
            </Animated.View>
          </Animated.View>
        </Animated.View>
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
