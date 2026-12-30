import { BottomTabBarHeightContext } from 'expo-router/js-tabs'
import { useContext } from 'react'
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { tokens } from '../tokens.generated'

/** Hauteur des onglets de la `JoTabBar`, hors filet et zone sûre. */
export const BOTTOM_NAV_HEIGHT = 80

/**
 * Zone sûre basse que l'écran doit réserver : sous la `JoTabBar`, qui occupe sa place et la porte déjà, rien ;
 * ailleurs, l'indicateur d'accueil (ou la barre de gestes).
 */
export function useBottomInset(): number {
  const insets = useSafeAreaInsets()
  return useContext(BottomTabBarHeightContext) === undefined ? insets.bottom : 0
}

/**
 * Marge basse d'une `BottomBar` : rien au-dessus de la `JoTabBar` ; ailleurs, la zone sûre et 16 pt de plus, pour que
 * le dernier bouton reste à portée de pouce.
 */
export function useBottomBarInset(): number {
  const insets = useSafeAreaInsets()
  return useContext(BottomTabBarHeightContext) === undefined ? insets.bottom + tokens.space[5] : 0
}

/** Ajoute `extra` au padding bas d'un style de contenu (`paddingBottom`, sinon `paddingVertical`, sinon `padding`). */
export function withBottomInset(style: StyleProp<ViewStyle>, extra: number): StyleProp<ViewStyle> {
  if (!extra) return style
  const flat = StyleSheet.flatten(style) ?? {}
  const base = flat.paddingBottom ?? flat.paddingVertical ?? flat.padding
  return [style, { paddingBottom: (typeof base === 'number' ? base : 0) + extra }]
}
