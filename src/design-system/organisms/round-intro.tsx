import { useState } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { useAnimatedStyle, useDerivedValue } from 'react-native-reanimated'
import { LightningIcon } from '../icons'
import { useReducedMotion } from '../motion'
import { Text } from '../atoms/text'
import { TopicChip, type TopicChipVisual } from '../molecules/topic-chip'
import { useTheme } from '../theme/theme-provider'
import { useCovered } from './intro-stage'
import { keyframe, SHUTTER, useTimeline } from '../timeline'
import { tokens, type CategoryCode } from '../tokens.generated'
import { RoundDots, type RoundResult } from '../atoms/round-dots'
import { useT } from '@/lib/i18n'

export interface RoundIntroProps extends TopicChipVisual {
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
  /** Déjà en place, sans entrée : ce sont les volets de `VersusIntro` qui la découvrent. */
  opened?: boolean
  /** L'écran est couvert : le moment de changer ce qui est dessous. */
  onCovered?: () => void
  onComplete?: () => void
}

/** Le bandeau est en travers de l'écran, à cette part de la séquence (`jo-round-cover` du lab). */
const COVERED = 0.14
/** Hauteur du bandeau (`h-[136px]` du lab). */
const BAND = 136

/** Annonce plein écran d'une manche : les volets du face-à-face se ferment, leur couture s'épaissit en bandeau. */
export function RoundIntro({
  round,
  total,
  topic,
  category,
  pictogram,
  official,
  results,
  bonus = false,
  animated = false,
  duration = 2400,
  elapsedMs,
  opened = false,
  onCovered,
  onComplete,
}: RoundIntroProps) {
  const tr = useT()
  const { colors, radius } = useTheme()
  const reduced = useReducedMotion()
  const t = useTimeline({ duration, elapsedMs, animated: animated && !reduced, held: 0.5, onComplete })
  useCovered(t, COVERED, onCovered)
  const window = useWindowDimensions()
  const [height, setHeight] = useState(window.height)
  // Les volets (`jo-round-top` / `bottom` du lab) : 1 hors de l'écran, 0 fermé. Découverts, ils ne font que s'ouvrir.
  const away = useDerivedValue(() =>
    keyframe(t.value, [
      [0, opened ? 0 : 1, SHUTTER],
      [0.14, 0],
      [0.84, 0, SHUTTER],
      [1, 1],
    ]),
  )
  const topPanel = useAnimatedStyle(() => ({ transform: [{ translateY: (-away.value * height) / 2 }] }))
  const bottomPanel = useAnimatedStyle(() => ({ transform: [{ translateY: (away.value * height) / 2 }] }))
  // Le bandeau est uni : l'étirer depuis la couture vaut le `clip-path` du lab.
  const band = useAnimatedStyle(() => ({
    opacity: keyframe(t.value, [
      [0.12, 0],
      [0.14, 1],
      [0.84, 1],
      [0.88, 0],
    ]),
    transform: [
      {
        scaleY: keyframe(t.value, [
          [0.14, 0.02],
          [0.24, 1],
          [0.76, 1],
          [0.84, 0.02],
        ]),
      },
    ],
  }))
  const stamp = useAnimatedStyle(() => ({
    opacity: keyframe(t.value, [
      [0.18, 0],
      [0.28, 1],
      [0.72, 1],
      [0.78, 0],
    ]),
    transform: [
      {
        scale: keyframe(t.value, [
          [0.18, 1.8],
          [0.28, 1],
          [0.72, 1],
          [0.78, 0.9],
        ]),
      },
    ],
  }))

  return (
    <View
      accessible
      accessibilityLabel={`Manche ${round} sur ${total}${bonus ? ', question bonus, points doublés' : ''}`}
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
    >
      <Animated.View
        style={[
          { position: 'absolute', top: 0, left: 0, right: 0, height: height / 2, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: tokens.space[5], paddingBottom: BAND / 2 + tokens.space[6], backgroundColor: colors.surface },
          topPanel,
        ]}
      >
        <TopicChip topic={topic} category={category} pictogram={pictogram} official={official} />
      </Animated.View>
      <Animated.View
        style={[
          { position: 'absolute', bottom: 0, left: 0, right: 0, height: height / 2, alignItems: 'center', gap: tokens.space[4], paddingTop: BAND / 2 + tokens.space[6], backgroundColor: colors.surface },
          bottomPanel,
        ]}
      >
        <RoundDots results={results} size={12} />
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
      </Animated.View>
      <View style={{ position: 'absolute', left: 0, right: 0, top: height / 2 - BAND / 2, height: BAND, overflow: 'hidden' }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.accent }, band]} />
        <Animated.View style={[{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: tokens.space[5] }, stamp]}>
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
        </Animated.View>
      </View>
    </View>
  )
}
