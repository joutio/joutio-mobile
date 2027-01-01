import { View } from 'react-native'
import { createContext, useContext, type ReactNode } from 'react'
import Animated, { Easing, Keyframe } from 'react-native-reanimated'
import { FLOATING_CLEARANCE, FLOATING_HEIGHT } from './floating-button'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { tokens } from '../tokens.generated'
import { BOLT_RISE, BOTTOM_NAV_HEIGHT, ScrollEndContext, useAboveTabBar, useBottomInset } from '../lib/tab-bar-inset'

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
 * Marge sous un élément flottant, comptée depuis le bas de l'écran qui le porte. Dans les onglets, il passe au-dessus de
 * l'éclair ; sur un écran sans barre d'onglets, sa place est ajoutée (`button.md` § FloatingButton) : `bottom` (zone sûre, barre
 * basse) ne la dépasse que s'il est plus haut. `aboveBar` : posé sur une `BottomBar`, qui s'écarte déjà de l'éclair.
 */
export function useFloatingInset(bottom: number, aboveBar = false): number {
  const insets = useSafeAreaInsets()
  const aboveTabBar = useAboveTabBar()
  const reserved = useContext(ReservedBottomContext)
  // La `JoTabBar` : ses onglets, son filet haut et la zone sûre.
  return (aboveTabBar ? bottom + (aboveBar ? 0 : BOLT_RISE) : Math.max(bottom, BOTTOM_NAV_HEIGHT + 1 + insets.bottom)) - reserved
}

/** Fin d'un contenu défilant sous un `FloatingButton`, pour une page d'onglets (`Screen` la réserve seul). */
export function useFloatingClearance(): number {
  // La liste rend déjà ce qui passe derrière la barre d'onglets.
  const scrollEnd = useContext(ScrollEndContext)
  return useFloatingInset(useBottomInset()) - scrollEnd + FLOATING_CLEARANCE
}

/**
 * Emplacement flottant d'un écran, en bas à droite. Toujours monté : ce qu'il montre entre et sort en mouvement.
 * `bottom` est la place prise sous lui (zone sûre, barre basse), `aboveBar` dit que c'est une barre basse. Sa taille ne dépend pas de ce qu'il montre :
 * un emplacement qui se viderait replierait l'élément sortant dans le coin.
 */
export function FloatingSlot({ bottom, aboveBar, children }: { bottom: number; aboveBar?: boolean; children: ReactNode }) {
  const inset = useFloatingInset(bottom, aboveBar)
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
