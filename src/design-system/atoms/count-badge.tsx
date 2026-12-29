import { View, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { Text } from './text'

/** Hauteur, et largeur au moins, sans l'anneau. */
const SIZE = 18
/** L'anneau du lab est à l'extérieur de la pastille ; ici la bordure est comprise dans la boîte, plus grande d'autant. */
const RING = 2

export interface CountBadgeProps {
  /** Absente à 0. */
  count: number
  /** `accent` : ce qui attend. `wrong` : des signalements, pour le staff seulement. */
  tone?: 'accent' | 'wrong'
  /** Au-delà, « 9+ » ou « 99+ ». */
  max?: 9 | 99
  /** Posée à cheval sur un visuel : cernée de 2 px du fond de l'écran. */
  outlined?: boolean
  /** Placement seulement. */
  style?: StyleProp<ViewStyle>
}

/**
 * Pastille de comptage, la seule du design system (`design/specs/components/primitives.md` § CountBadge) : cloche, onglets, barre
 * du bas, lignes et vignettes. Muette : le nom accessible de son porteur dit le nombre et ce qu'il compte.
 */
export function CountBadge({ count, tone = 'accent', max = 9, outlined = false, style }: CountBadgeProps) {
  const { colors, radius } = useTheme()
  if (count <= 0) return null
  const ring = outlined ? RING : 0
  return (
    <View
      style={[
        {
          minWidth: SIZE + ring * 2,
          height: SIZE + ring * 2,
          paddingHorizontal: tokens.space[2],
          borderRadius: radius.full,
          backgroundColor: tone === 'wrong' ? colors.wrong : colors.accent,
          borderWidth: ring,
          borderColor: colors.bg,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <Text variant="caption" weight="600" color={tone === 'wrong' ? colors.onWrong : 'onAccent'} maxFontSizeMultiplier={1.2} style={{ lineHeight: SIZE }}>
        {count > max ? `${max}+` : count}
      </Text>
    </View>
  )
}
