import { View } from 'react-native'
import { useT } from '@/lib/i18n'
import { DotsThreeIcon } from '../icons'
import { HAIRLINE } from '../theme/hairline'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'

export interface RankingGapProps {
  /** Premier et dernier rangs passés. */
  from: number
  to: number
}

/** Les rangs passés entre la fin d'un classement affiché et la ligne du joueur (`listes.md` § RankingList). */
export function RankingGap({ from, to }: RankingGapProps) {
  const t = useT()
  const { colors } = useTheme()
  return (
    // Les points sont dans la colonne des rangs, qu'ils prolongent.
    <View
      accessible
      accessibilityLabel={t('ds.ranksSkipped', { from, to })}
      style={{ height: 40, justifyContent: 'center', paddingLeft: tokens.space[5], borderBottomWidth: HAIRLINE, borderBottomColor: colors.border }}
    >
      <View style={{ width: 28, alignItems: 'center' }}>
        <DotsThreeIcon size={24} weight="bold" color={colors.muted} />
      </View>
    </View>
  )
}
