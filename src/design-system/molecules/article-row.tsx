import type { ReactNode } from 'react'
import { View } from 'react-native'
import { PressableScale } from '../atoms/pressable-scale'
import { Text } from '../atoms/text'
import { CaretRightIcon } from '../icons'
import { HAIRLINE } from '../theme/hairline'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'

export interface ArticleRowProps {
  /** L'article lui-même, en 40 pt : un avatar, une emote. Pas encore utilisable, il est rendu éteint (iOS ne grise pas une vue). */
  visual: ReactNode
  title: string
  /** Sorte d'article : « Emote ». */
  sub: string
  /** Toute la ligne ouvre la feuille de l'article. */
  onOpen: () => void
  last?: boolean
}

/** Un article du Coffre sur une ligne, dans une carte commune. Comment il s'obtient se lit dans sa feuille. */
export function ArticleRow({ visual, title, sub, onOpen, last = false }: ArticleRowProps) {
  const { colors } = useTheme()
  return (
    <PressableScale
      pressedScale={1}
      ripple
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${sub}`}
      onPress={onOpen}
      style={({ pressed }) => ({
        minHeight: 64,
        flexDirection: 'row',
        alignItems: 'center',
        gap: tokens.space[4],
        paddingHorizontal: tokens.space[5],
        paddingVertical: tokens.space[3],
        backgroundColor: pressed ? colors.hover : 'transparent',
      })}
    >
      {visual}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="headline" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="caption" color="muted" numberOfLines={1}>
          {sub}
        </Text>
      </View>
      <CaretRightIcon size={20} color={colors.muted} />
      {!last && <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: HAIRLINE, backgroundColor: colors.border }} />}
    </PressableScale>
  )
}
