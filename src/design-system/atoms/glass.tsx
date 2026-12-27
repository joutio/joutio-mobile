import { StyleSheet, View } from 'react-native'
import { useTheme } from '../theme/theme-provider'

/**
 * Fond `glass` du lab (`jo-glass`) : la teinte `glass` sur le fond de l'écran, opaque. Barre d'onglets, barre
 * d'actions d'un écran, saisie du chat.
 */
export function GlassBackground() {
  const { colors } = useTheme()
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.glass }]} />
    </View>
  )
}
