import { BottomTabBarHeightContext } from 'expo-router/js-tabs'
import { createContext, useContext } from 'react'
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { tokens } from '../tokens.generated'

/** Hauteur des onglets de la `JoTabBar`, hors filet et zone sûre. */
export const BOTTOM_NAV_HEIGHT = 80

/** L'éclair et sa bordure dépassent d'autant au-dessus des onglets : ce qui défile et ce qui est fixe s'en écartent. */
export const BOTTOM_NAV_RISE = 29

/**
 * L'écran descend d'autant derrière la `JoTabBar`, pour se voir dans l'encoche de l'éclair : ce qui défile rend cette
 * hauteur en fin de contenu, ce qui est fixe s'en écarte.
 */
export const BOTTOM_NAV_OVERLAP = 44

/** L'écran est au-dessus de la `JoTabBar`. */
export const useAboveTabBar = () => useContext(BottomTabBarHeightContext) !== undefined

/**
 * Place basse que l'écran doit réserver : dans les onglets, ce qui passe derrière la `JoTabBar`, qui porte déjà la zone
 * sûre, et ce dont l'éclair dépasse ; ailleurs, l'indicateur d'accueil (ou la barre de gestes).
 */
export function useBottomInset(): number {
  const insets = useSafeAreaInsets()
  return useAboveTabBar() ? BOTTOM_NAV_OVERLAP + BOTTOM_NAV_RISE : insets.bottom
}

/**
 * Marge basse d'une `BottomBar` : au-dessus de la `JoTabBar`, ce qui passe derrière elle, la place de l'éclair et 8 pt ;
 * ailleurs, la zone sûre et 16 pt de plus, pour que le dernier bouton reste à portée de pouce.
 */
export function useBottomBarInset(): number {
  const insets = useSafeAreaInsets()
  return useAboveTabBar() ? BOTTOM_NAV_OVERLAP + BOTTOM_NAV_RISE + tokens.space[3] : insets.bottom + tokens.space[5]
}

/**
 * Place à rendre en fin de liste quand l'écran ne défile pas lui-même : sa liste va jusque derrière la `JoTabBar`. Posée par
 * les gabarits, lue par chaque défilement (`LoadMoreScrollView`, `TabScrollView`, `TabList`) ; remise à 0 dans une feuille.
 */
export const ScrollEndContext = createContext(0)

/** Ajoute `extra` au padding bas d'un style de contenu (`paddingBottom`, sinon `paddingVertical`, sinon `padding`). */
export function withBottomInset(style: StyleProp<ViewStyle>, extra: number): StyleProp<ViewStyle> {
  if (!extra) return style
  const flat = StyleSheet.flatten(style) ?? {}
  const base = flat.paddingBottom ?? flat.paddingVertical ?? flat.padding
  return [style, { paddingBottom: (typeof base === 'number' ? base : 0) + extra }]
}
