import { View, type StyleProp, type ViewStyle } from 'react-native'
import { TierMedal } from '../atoms/tier-medal'
import type { Icon } from '../icons'
import { HAIRLINE } from '../theme/hairline'
import { useTheme } from '../theme/theme-provider'
import { tokens, type TierCode } from '../tokens.generated'
import { Text } from '../atoms/text'
import { t, tierKey } from '@/lib/i18n'

export interface LadderRung {
  tier: TierCode
  /** Nom de la ligne ; le palier par défaut. Exploits : le nom du haut fait (« Éclair »). */
  title?: string
  /** Condition du palier, en entier (passe à la ligne). */
  rule: string
  /** `Acquis`, avancement ou tiret. */
  status: string
  /** Médaille pleine, sinon verrouillée. */
  earned?: boolean
}

export interface RankLadderProps {
  rungs: readonly LadderRung[]
  /** Icône de la famille de badges, portée par chaque médaille. */
  icon?: Icon
  style?: StyleProp<ViewStyle>
}

/** Les paliers d'un badge, du Fer au Diamant, chacun avec sa médaille. */
export function RankLadder({ rungs, icon, style }: RankLadderProps) {
  const { colors, radius } = useTheme()
  return (
    <View style={[{ overflow: 'hidden', borderRadius: radius.md, backgroundColor: colors.raised }, style]}>
      {rungs.map((rung, index) => (
        <View
          key={rung.tier}
          accessible
          accessibilityLabel={[rung.title ?? t(tierKey(rung.tier)), rung.rule, rung.status].join(', ')}
          style={{
            minHeight: 64,
            flexDirection: 'row',
            alignItems: 'center',
            gap: tokens.space[4],
            paddingHorizontal: tokens.space[5],
            paddingVertical: tokens.space[3],
            borderBottomWidth: index < rungs.length - 1 ? HAIRLINE : 0,
            borderBottomColor: colors.border,
          }}
        >
          <TierMedal tier={rung.tier} icon={icon} size={44} state={rung.earned ? 'earned' : 'locked'} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="body" numberOfLines={1}>
              {rung.title ?? t(tierKey(rung.tier))}
            </Text>
            <Text variant="caption" color="muted">
              {rung.rule}
            </Text>
          </View>
          <Text variant="body" color="muted" numberOfLines={1}>
            {rung.status}
          </Text>
        </View>
      ))}
    </View>
  )
}
