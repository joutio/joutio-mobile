import { View, type StyleProp, type ViewStyle } from 'react-native'
import { ArrowsDownUpIcon } from '../icons'
import { tokens } from '../tokens.generated'
import { Chip } from '../atoms/chip'
import { Text } from '../atoms/text'
import { useT } from '@/lib/i18n'

export interface ListSummaryProps {
  /** Total après filtres, déjà composé (« 42 parties »). */
  count: string
  /** Libellé du tri choisi. */
  sort: string
  /** Filtres actifs, quand la feuille du tri porte aussi les filtres : leur nombre reste visible sur le bouton. */
  filters?: number
  onSort?: () => void
  style?: StyleProp<ViewStyle>
}

/** Ligne au-dessus d'une liste paginée : le total à gauche, le bouton de tri à droite (`primitives.md` § ListSummary). */
export function ListSummary({ count, sort, filters, onSort, style }: ListSummaryProps) {
  const t = useT()
  const active = filters ? t(filters > 1 ? 'ds.filtersMany' : 'ds.filtersOne', { count: filters }) : ''
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: tokens.space[3] }, style]}>
      <Text variant="callout" color="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
        {count}
      </Text>
      <Chip
        icon={ArrowsDownUpIcon}
        badge={filters}
        accessibilityLabel={filters === undefined ? undefined : [t('ds.sortAndFilter', { sort }), active].filter(Boolean).join(', ')}
        onPress={onSort}
      >
        {sort}
      </Chip>
    </View>
  )
}
