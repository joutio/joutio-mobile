import { memo } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { LockSimpleIcon } from '../icons'
import { useTheme } from '../theme/theme-provider'

/**
 * Élément de rang verrouillé (`opacity-40 grayscale` du lab). iOS ignore le filtre `grayscale` : le gris est porté par
 * les images (`*-locked.png`, `npm run assets:sync`) et les couleurs (`greyscale`), pas par ce style.
 */
export const LOCKED_STYLE = { opacity: 0.4 } satisfies ViewStyle

/** Pastille cadenas, à positionner dans un parent relatif. Décorative : le parent annonce « verrouillé ». */
export const LockBadge = memo(function LockBadge({ size, style }: { size: number; style?: StyleProp<ViewStyle> }) {
  const { colors, radius } = useTheme()
  return (
    <View
      style={[
        {
          position: 'absolute',
          width: size,
          height: size,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: radius.full,
          backgroundColor: colors.text,
        },
        style,
      ]}
    >
      <LockSimpleIcon weight="fill" size={size / 2} color={colors.bg} />
    </View>
  )
})
