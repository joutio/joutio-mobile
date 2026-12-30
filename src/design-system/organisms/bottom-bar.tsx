import type { ReactNode } from 'react'
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native'
import { GlassBackground } from '../atoms/glass'
import { useBottomBarInset } from '../lib/tab-bar-inset'
import { HAIRLINE } from '../theme/hairline'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'

/**
 * Barre fixe sous le contenu, la même pour tous les gabarits d'écran : fond de la barre d'onglets, filet haut
 * permanent, zone sûre et 16 pt de plus hors des onglets (`navigation.md` § Screen). Le contenu donne ses marges :
 * `BottomActions` pour des actions, celles de la ligne pour la ligne du joueur.
 */
export function BottomBar({ onLayout, style, children }: { onLayout?: (event: LayoutChangeEvent) => void; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { colors } = useTheme()
  const paddingBottom = useBottomBarInset()
  return (
    <View onLayout={onLayout} style={[{ paddingBottom, borderTopWidth: HAIRLINE, borderTopColor: colors.border }, style]}>
      <GlassBackground />
      {children}
    </View>
  )
}

/** Actions d'une `BottomBar` : gouttière de l'écran, 8 pt au-dessus, au-dessous et entre elles. */
export function BottomActions({ children }: { children: ReactNode }) {
  return <View style={styles.actions}>{children}</View>
}

const styles = StyleSheet.create({
  actions: { gap: tokens.space[3], paddingHorizontal: tokens.space[5], paddingVertical: tokens.space[3] },
})
