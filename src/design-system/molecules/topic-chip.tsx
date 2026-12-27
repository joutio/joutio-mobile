import { View, type StyleProp, type ViewStyle } from 'react-native'
import { CategoryIcon } from '../atoms/category-icon'
import { useTheme } from '../theme/theme-provider'
import { tokens, type CategoryCode } from '../tokens.generated'
import { Text } from '../atoms/text'

export interface TopicChipProps {
  topic: string
  category: CategoryCode
  /** Précision après le sujet, derrière un point médian (« 7 manches »). */
  detail?: string
  style?: StyleProp<ViewStyle>
}

/** Le sujet d'un duel, partout le même : icône d'univers en pastille ronde, puis son nom. */
export function TopicChip({ topic, category, detail, style }: TopicChipProps) {
  const { colors, radius, categoryColor } = useTheme()
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          maxWidth: '100%',
          gap: tokens.space[3],
          paddingVertical: tokens.space[2],
          paddingLeft: tokens.space[2],
          paddingRight: tokens.space[4],
          borderRadius: radius.full,
          backgroundColor: colors.raised,
        },
        style,
      ]}
    >
      <View
        style={{ width: 24, height: 24, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: categoryColor(category) }}
      >
        <CategoryIcon category={category} size={12} weight="fill" color={colors.onAccent} />
      </View>
      <Text variant="caption" weight="600" numberOfLines={1} style={{ flexShrink: 1 }}>
        {detail ? `${topic} · ${detail}` : topic}
      </Text>
    </View>
  )
}
