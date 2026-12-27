import { Image } from 'expo-image'
import { useState } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { CategoryIcon } from '../atoms/category-icon'
import { categoryInk } from '../theme/color'
import { useTheme } from '../theme/theme-provider'
import { tokens, type CategoryCode } from '../tokens.generated'
import { PressableScale } from '../atoms/pressable-scale'
import { Text } from '../atoms/text'
import { categoryKey, t } from '@/lib/i18n'
import { OfficialBadge } from '../atoms/premium-badge'

export interface TopicCardProps {
  title: string
  /** Sujet éditorial de Joutio (`OfficialBadge` après le nom) ; obligatoire : chaque sujet affiché dit s'il l'est. */
  official: boolean
  category: CategoryCode
  orientation?: 'portrait' | 'landscape'
  /** URL ou actif local. Absente ou en échec : fond de l'univers et son icône. */
  image?: string | number
  onPress?: () => void
  /** Nom accessible, par défaut « titre, univers » (le Top 10 y ajoute le rang). */
  accessibilityLabel?: string
  style?: StyleProp<ViewStyle>
}

/** Carte de sujet : visuel (16:9 en paysage, 3:4 en portrait), univers et nom. Repli du visuel : bannière, sinon univers. */
export function TopicCard({ title, official, category, orientation = 'landscape', image, onPress, accessibilityLabel, style }: TopicCardProps) {
  const { colors, radius, categoryColor, scheme } = useTheme()
  const portrait = orientation === 'portrait'
  const color = categoryColor(category)
  const [failedImage, setFailedImage] = useState<string | number>()
  const shown = image !== undefined && image !== failedImage
  return (
    <PressableScale
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel ?? `${title}, ${t(categoryKey(category))}`}
      disabled={!onPress}
      pressedScale={0.99}
      onPress={onPress}
      style={[{ alignSelf: 'stretch', overflow: 'hidden', borderRadius: radius.md, backgroundColor: colors.raised }, portrait && { aspectRatio: 3 / 4 }, style]}
    >
      <View
        style={[
          { alignItems: 'center', justifyContent: 'center', backgroundColor: shown ? undefined : color },
          portrait ? { flex: 1, minHeight: 0 } : { aspectRatio: 16 / 9 },
        ]}
      >
        {shown ? (
          <Image
            source={typeof image === 'number' ? image : { uri: image }}
            contentFit="cover"
            // Couleur d'univers sur l'image elle-même, visible à travers une bannière détourée, sans vue colorée dessous.
            style={{ position: 'absolute', inset: 0, backgroundColor: color }}
            transition={tokens.motion.micro.duration}
            onError={() => setFailedImage(image)}
          />
        ) : (
          <CategoryIcon category={category} size={28} weight="fill" color={colors.onAccent} style={{ opacity: 0.8 }} />
        )}
      </View>
      <View style={{ gap: tokens.space[1], paddingHorizontal: tokens.space[4], paddingTop: tokens.space[3], paddingBottom: tokens.space[4] }}>
        <Text variant="caption" weight="600" color={categoryInk(color, colors.text, scheme)} numberOfLines={1}>
          {t(categoryKey(category))}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] }}>
          <Text variant="callout" weight="600" numberOfLines={1} style={{ flexShrink: 1 }}>
            {title}
          </Text>
          {official && <OfficialBadge size={16} />}
        </View>
      </View>
    </PressableScale>
  )
}
