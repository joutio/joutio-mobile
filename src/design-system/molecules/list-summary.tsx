import { View, type StyleProp, type ViewStyle } from 'react-native'
import { ArrowsDownUpIcon } from '../icons'
import { tokens } from '../tokens.generated'
import { Chip } from '../atoms/chip'
import { Text } from '../atoms/text'

export interface ListSummaryProps {
  /** Total après filtres, déjà composé (« 42 parties »). */
  count: string
  /** Libellé du tri choisi. */
  sort: string
  onSort?: () => void
  style?: StyleProp<ViewStyle>
}

/** Ligne au-dessus d'une liste paginée : le total à gauche, le bouton de tri à droite (`primitives.md` § ListSummary). */
export function ListSummary({ count, sort, onSort, style }: ListSummaryProps) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: tokens.space[3] }, style]}>
      <Text variant="callout" color="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
        {count}
      </Text>
      <Chip icon={ArrowsDownUpIcon} onPress={onSort}>
        {sort}
      </Chip>
    </View>
  )
}
