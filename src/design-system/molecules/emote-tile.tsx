import { type StyleProp, type ViewStyle } from 'react-native'
import { Emote, type EmoteProps } from '../atoms/emote'
import { PressableScale } from '../atoms/pressable-scale'
import { Text } from '../atoms/text'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'

export interface EmoteTileProps {
  code: EmoteProps['code']
  label: string
  onSelect: () => void
  style?: StyleProp<ViewStyle>
}

/** Une emote à envoyer : la toucher l'envoie, sans confirmation. */
export function EmoteTile({ code, label, onSelect, style }: EmoteTileProps) {
  const { colors, radius } = useTheme()
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      haptic="selection"
      onPress={onSelect}
      style={[
        {
          alignItems: 'center',
          gap: tokens.space[2],
          borderRadius: radius.md,
          backgroundColor: colors.raised,
          paddingHorizontal: tokens.space[3],
          paddingVertical: tokens.space[4],
        },
        style,
      ]}
    >
      <Emote code={code} />
      <Text variant="caption" weight="600" align="center" numberOfLines={1} style={{ alignSelf: 'stretch' }}>
        {label}
      </Text>
    </PressableScale>
  )
}
