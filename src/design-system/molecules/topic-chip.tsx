import { Image } from 'expo-image'
import { useState } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { CategoryIcon } from '../atoms/category-icon'
import { OfficialBadge } from '../atoms/premium-badge'
import { mix, tint } from '../theme/color'
import { useTheme } from '../theme/theme-provider'
import { tokens, type CategoryCode } from '../tokens.generated'
import { Text } from '../atoms/text'

export interface TopicChipProps {
  topic: string
  category: CategoryCode
  /** Pictogramme du sujet, dans un disque. Absent ou en échec : l'icône de l'univers. */
  pictogram?: string
  /** Sujet de l'équipe : `OfficialBadge` après le nom, toujours visible. */
  official?: boolean
  /** Précision après le sujet, derrière un point médian (« 7 manches »). */
  detail?: string
  /** Posée sur une image ou une carte : fond `glass`, sans filet, comme la pastille de mode du matchmaking. */
  glass?: boolean
  style?: StyleProp<ViewStyle>
}

/** Le sujet, tel que les écrans d'un duel le passent à `TopicChip`. */
export type TopicChipVisual = Pick<TopicChipProps, 'pictogram' | 'official'>

/** Le picto est agrandi de 15 % dans son disque, comme au lab. */
const PICTO = 48

/** Le sujet d'un duel, partout le même : la pastille d'un univers sur `joutio.com`, son picto ou son icône teintée, puis le nom. */
export function TopicChip({ topic, category, pictogram, official = false, detail, glass = false, style }: TopicChipProps) {
  const { colors, radius, categoryColor } = useTheme()
  const [failed, setFailed] = useState<string>()
  const picture = pictogram && pictogram !== failed ? pictogram : undefined
  const inset = picture ? 4 : 6
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          maxWidth: '100%',
          minHeight: 44,
          gap: tokens.space[3],
          paddingVertical: inset,
          paddingLeft: inset,
          paddingRight: tokens.space[5],
          borderRadius: radius.full,
          borderWidth: glass ? 0 : 1,
          borderColor: colors.border,
          backgroundColor: glass ? colors.glass : colors.surface,
        },
        style,
      ]}
    >
      {picture ? (
        // Un picto a son propre fond : aucune couleur d'univers dessous, elle dépasserait en liseré.
        <View style={{ width: PICTO, height: PICTO, borderRadius: radius.full, overflow: 'hidden' }}>
          <Image source={{ uri: picture }} contentFit="cover" style={{ width: PICTO, height: PICTO, transform: [{ scale: 1.15 }] }} onError={() => setFailed(picture)} />
        </View>
      ) : (
        <View
          style={{ width: 32, height: 32, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: tint(categoryColor(category)) }}
        >
          <CategoryIcon category={category} size={18} weight="fill" color={mix(categoryColor(category), colors.text, 0.7)} />
        </View>
      )}
      <View style={{ flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] }}>
        {/* Le picto donne la hauteur de deux lignes ; l'icône, d'une seule. */}
        <Text variant="callout" weight="600" numberOfLines={picture ? 2 : 1} style={[{ flexShrink: 1 }, picture !== undefined && { lineHeight: 20 }]}>
          {topic}
        </Text>
        {official && <OfficialBadge size={16} />}
        {detail && (
          <Text variant="callout" weight="600">
            · {detail}
          </Text>
        )}
      </View>
    </View>
  )
}
