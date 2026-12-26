import { BottomTabBarHeightContext } from 'expo-router/js-tabs'
import { View } from 'react-native'
import { createContext, useContext, type ReactNode } from 'react'
import Animated, { Easing, Keyframe } from 'react-native-reanimated'
import { FLOATING_CLEARANCE, FLOATING_HEIGHT } from '../primitives/floating-button'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { tokens } from '../tokens.generated'
import { BOTTOM_NAV_HEIGHT } from './bottom-nav'
import { useBottomInset } from './tab-bar-inset'

/** Entrée depuis le coin bas droit, avec un léger dépassement ; sortie brève, sans rebond. */
const ENTER = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 16 }, { scale: 0.9 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }], easing: Easing.bezier(0.2, 0.9, 0.3, 1.25) },
}).duration(280)
const EXIT = new Keyframe({
  0: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
  100: { opacity: 0, transform: [{ translateY: 12 }, { scale: 0.94 }], easing: Easing.in(Easing.quad) },
}).duration(140)

/** Place que l'écran réserve déjà sous son contenu (`Screen` sans défilement) : un emplacement posé dedans la déduit. */
export const ReservedBottomContext = createContext(0)

/**
 * Marge sous un élément flottant, comptée depuis le bas de l'écran qui le porte : la même partout, comme si la barre
 * d'onglets était là (`button.md` § FloatingButton). Sur un écran sans elle, sa place est ajoutée ; `bottom` (zone
 * sûre, barre basse) ne la dépasse que s'il est plus haut.
 */
export function useFloatingInset(bottom: number): number {
  const insets = useSafeAreaInsets()
  const withTabBar = useContext(BottomTabBarHeightContext) !== undefined
  // La `JoTabBar` : ses onglets, son filet haut et la zone sûre.
  const reserved = useContext(ReservedBottomContext)
  return (withTabBar ? bottom : Math.max(bottom, BOTTOM_NAV_HEIGHT + 1 + insets.bottom)) - reserved
}

/** Fin d'un contenu défilant sous un `FloatingButton`, pour une page d'onglets (`Screen` la réserve seul). */
export function useFloatingClearance(): number {
  return useFloatingInset(useBottomInset()) + FLOATING_CLEARANCE
}

/**
 * Emplacement flottant d'un écran, en bas à droite. Toujours monté : ce qu'il montre entre et sort en mouvement.
 * `bottom` est la place prise sous lui (zone sûre, barre basse). Sa taille ne dépend pas de ce qu'il montre :
 * un emplacement qui se viderait replierait l'élément sortant dans le coin.
 */
export function FloatingSlot({ bottom, children }: { bottom: number; children: ReactNode }) {
  const inset = useFloatingInset(bottom)
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: tokens.space[5],
        right: tokens.space[5],
        bottom: tokens.space[5] + inset,
        height: FLOATING_HEIGHT,
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'flex-end',
      }}
    >
      {children ? (
        <Animated.View entering={ENTER} exiting={EXIT} style={{ transformOrigin: 'right bottom' }}>
          {children}
        </Animated.View>
      ) : null}
    </View>
  )
}
