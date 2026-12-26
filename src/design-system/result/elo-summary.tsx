import { View, type StyleProp, type ViewStyle } from 'react-native'
import { ArrowDownIcon } from '../icons'
import { Text } from '../primitives/text'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { useT } from '@/lib/i18n'

export interface EloSummaryProps {
  elo: number
  /** Variation de la partie. */
  delta: number
  /** Rang atteint, par exemple `Or`. */
  rank: string
  /** Seuil du rang atteint. */
  floor: number
  /** Rang suivant et son seuil ; absent au rang maximal (ni jauge ni reste à gagner). */
  next?: { rank: string; at: number }
  /** Écran court : Elo en `numericLarge`. */
  compact?: boolean
  style?: StyleProp<ViewStyle>
}

const GAUGE_HEIGHT = 14
const GAUGE_MAX_WIDTH = 288

const percent = (value: number) => `${Math.min(100, Math.max(0, value))}%` as const

/** Le rang : Elo, variation de la partie, et jauge jusqu'au rang suivant, où la part de la partie est en couleur. */
export function EloSummary({ elo, delta, rank, floor, next, compact = false, style }: EloSummaryProps) {
  const t = useT()
  const { colors, radius } = useTheme()
  const sign = delta > 0 ? '+' : delta < 0 ? '−' : ''
  // La partie a fait repasser sous le seuil du rang suivant : on le dit, la couleur ne suffit pas.
  const demoted = next !== undefined && elo - delta >= next.at
  const share = (value: number) => (next ? ((value - floor) / (next.at - floor)) * 100 : 0)
  // Acquis avant la partie, puis ce qu'elle a ajouté (vert) ou retiré (rouge).
  const kept = share(Math.min(elo, elo - delta))
  const moved = share(Math.max(elo, elo - delta)) - Math.max(0, kept)

  const title = t('ds.rankTitle', { rank })
  const demotion = demoted ? t('ds.rankDemoted', { rank }) : undefined
  const remaining = next ? t(demoted ? 'ds.rankRecover' : 'ds.rankRemaining', { left: Math.max(0, next.at - elo), next: next.rank }) : undefined
  const spoken = [title, demotion, remaining].filter(Boolean).join(', ')

  return (
    <View
      accessible
      accessibilityLabel={t('ds.eloA11y', { elo, sign: t(delta >= 0 ? 'ds.plus' : 'ds.minus'), delta: Math.abs(delta), next: `, ${spoken}` })}
      style={[{ alignSelf: 'stretch', alignItems: 'center', gap: compact ? tokens.space[2] : tokens.space[5] }, style]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] }}>
        <Text variant="callout" weight="600" color="muted">
          {title}
        </Text>
        {demoted && <ArrowDownIcon size={14} weight="bold" color={colors.muted} />}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: tokens.space[3] }}>
        <Text variant={compact ? 'numericLarge' : 'numericHero'}>{elo}</Text>
        <Text variant="numericMedium" color={delta > 0 ? 'correct' : delta < 0 ? 'wrong' : 'muted'}>{`${sign}${Math.abs(delta)}`}</Text>
      </View>
      {next && (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[3], width: '100%', maxWidth: GAUGE_MAX_WIDTH }}>
            <Text variant="caption" color="muted">
              {rank}
            </Text>
            <View style={{ flex: 1, height: GAUGE_HEIGHT, borderRadius: radius.full, overflow: 'hidden', backgroundColor: colors.raised }}>
              <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: percent(kept), backgroundColor: colors.text }} />
              <View
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: percent(kept),
                  width: percent(moved),
                  backgroundColor: delta < 0 ? colors.wrong : colors.correct,
                }}
              />
            </View>
            <Text variant="caption" color="muted">
              {next.rank}
            </Text>
          </View>
          <View>
            {demotion && (
              <Text variant="callout" weight="700" align="center">
                {demotion}
              </Text>
            )}
            <Text variant="callout" color="muted" align="center">
              {remaining}
            </Text>
          </View>
        </>
      )}
    </View>
  )
}
