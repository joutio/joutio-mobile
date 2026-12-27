import { View, type StyleProp, type ViewStyle } from 'react-native'
import { PressableScale } from '../atoms/pressable-scale'
import { Text } from '../atoms/text'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { t, useT } from '@/lib/i18n'

export type ReviewAnswer = 'correct' | 'wrong' | 'none'

const LABELS = (): Record<ReviewAnswer, string> => ({ correct: t('ds.correctLower'), wrong: t('ds.wrongLower'), none: t('ds.noAnswer') })

export interface ReviewRoundTab {
  me: ReviewAnswer
  opponent: ReviewAnswer
  /** Points gagnés sur la manche. */
  points: number
}

export interface RoundReviewTabsProps {
  rounds: readonly ReviewRoundTab[]
  value: number
  onChange?: (index: number) => void
  /** Pseudonymes, lus par les lecteurs d'écran (jamais « toi »). */
  me: string
  opponent: string
  /** Écran court : onglets bas (44 pt), sans les points de la manche, gardés pour les lecteurs d'écran. */
  compact?: boolean
  style?: StyleProp<ViewStyle>
}

const COMPACT_HEIGHT = 44

/** Sélecteur de manche de la revue : mon résultat à gauche, celui de l'adversaire à droite. */
export function RoundReviewTabs({ rounds, value, onChange, me, opponent, compact = false, style }: RoundReviewTabsProps) {
  const t = useT()
  const { colors, radius } = useTheme()
  // Sans réponse, carré vide : une teinte de fond se confond avec l'onglet, et la forme distingue sans la couleur.
  const dot = (answer: ReviewAnswer) =>
    answer === 'none' ? { borderWidth: 1.5, borderColor: colors.muted } : { backgroundColor: answer === 'correct' ? colors.correct : colors.wrong }
  return (
    <View accessibilityLabel={t('ds.rounds')} style={[{ flexDirection: 'row', gap: tokens.space[2] }, style]}>
      {rounds.map((round, index) => {
        const current = index === value
        return (
          <PressableScale
            key={index}
            accessibilityRole="tab"
            accessibilityState={{ selected: current }}
            accessibilityLabel={`Question ${index + 1} : ${me}, ${LABELS()[round.me]} ; ${opponent}, ${LABELS()[round.opponent]} ; ${round.points} points`}
            onPress={() => onChange?.(index)}
            style={{
              flex: 1,
              minWidth: 0,
              alignItems: 'center',
              justifyContent: 'center',
              gap: compact ? tokens.space[1] : tokens.space[2],
              height: compact ? COMPACT_HEIGHT : undefined,
              paddingVertical: compact ? 0 : tokens.space[3],
              paddingHorizontal: tokens.space[1],
              borderRadius: radius.md,
              // Filet constant : l'anneau de l'onglet courant se pose par-dessus, le contenu ne bouge pas.
              borderWidth: 1,
              borderColor: current ? colors.accent : colors.border,
              backgroundColor: current ? colors.warm : 'transparent',
            }}
          >
            {current && (
              <View
                pointerEvents="none"
                style={{ position: 'absolute', top: -1, right: -1, bottom: -1, left: -1, borderRadius: radius.md, borderWidth: 2, borderColor: colors.accent }}
              />
            )}
            <Text variant="caption" weight="600" color="muted">
              Q{index + 1}
            </Text>
            <View style={{ flexDirection: 'row', gap: tokens.space[2] }}>
              <View style={[{ width: 8, height: 8, borderRadius: 2 }, dot(round.me)]} />
              <View style={[{ width: 8, height: 8, borderRadius: 2 }, dot(round.opponent)]} />
            </View>
            {!compact && (
              <Text variant="caption" weight="600" mono>
                {round.points}
              </Text>
            )}
          </PressableScale>
        )
      })}
    </View>
  )
}
