import { Image } from 'expo-image'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { PressableScale } from '../atoms/pressable-scale'
import { Text } from '../atoms/text'

export interface MediaTileProps {
  src: string
  /** Où l'image est utilisée. */
  label: string
  /** Date ou taille, selon le tri. */
  sub: string
  /** Non utilisée : point rouge sur le coin gauche, là où `TopicTile` porte les signalements. `label` le dit aussi en toutes lettres. */
  unused?: boolean
  onPress?: () => void
  style?: StyleProp<ViewStyle>
}

/** Image stockée, dans la grille du staff : la vignette carrée, puis où elle est utilisée. */
export function MediaTile({ src, label, sub, unused = false, onPress, style }: MediaTileProps) {
  const { colors, radius } = useTheme()
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${sub}`}
      pressedScale={0.98}
      onPress={onPress}
      style={[{ gap: tokens.space[1] }, style]}
    >
      <View style={{ aspectRatio: 1, marginBottom: tokens.space[2] }}>
        <Image source={src} recyclingKey={src} contentFit="cover" style={{ flex: 1, borderRadius: radius.md, backgroundColor: colors.raised }} />
        {unused && (
          <View
            style={{
              position: 'absolute',
              top: -6,
              left: -6,
              width: 18,
              height: 18,
              borderRadius: radius.full,
              backgroundColor: colors.wrong,
              borderWidth: 2,
              borderColor: colors.bg,
            }}
          />
        )}
      </View>
      <Text variant="callout" numberOfLines={1}>
        {label}
      </Text>
      <Text variant="caption" color="muted" numberOfLines={1}>
        {sub}
      </Text>
    </PressableScale>
  )
}
