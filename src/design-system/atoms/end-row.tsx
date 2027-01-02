import type { StyleProp, ViewStyle } from 'react-native'
import type { Icon } from '../icons'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { PressableScale } from './pressable-scale'
import { Text } from './text'

/** Hauteur commune à toutes les fins de liste : rien ne bouge quand l'une remplace l'autre. */
export const END_ROW_HEIGHT = 56

export interface EndRowProps {
  label: string
  icon: Icon
  /** Ouvre une page : libellé à gauche et icône au bord droit, comme une ligne. Sinon centrés, la suite arrive sur place. */
  opens?: boolean
  /** Dernière ligne d'une carte qui existe déjà : sans fond à elle. */
  attached?: boolean
  onPress?: () => void
  style?: StyleProp<ViewStyle>
}

/** Ce qui se touche au bout d'une liste (`SeeAllRow`, `FeedFooter`). */
export function EndRow({ label, icon: IconComponent, opens = false, attached = false, onPress, style }: EndRowProps) {
  const { colors, radius } = useTheme()
  return (
    <PressableScale
      accessibilityRole="button"
      pressedScale={attached ? 1 : 0.98}
      ripple
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: END_ROW_HEIGHT,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: opens ? 'space-between' : 'center',
          gap: 6,
          paddingHorizontal: tokens.space[5],
        },
        attached ? { backgroundColor: pressed ? colors.hover : undefined } : { borderRadius: radius.lg, backgroundColor: colors.raised },
        style,
      ]}
    >
      <Text variant="callout" weight="600">
        {label}
      </Text>
      <IconComponent size={16} weight="bold" color={colors.muted} />
    </PressableScale>
  )
}
