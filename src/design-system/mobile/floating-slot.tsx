import type { ReactNode } from 'react'
import Animated, { Easing, Keyframe } from 'react-native-reanimated'
import { FLOATING_HEIGHT } from '../primitives/floating-button'
import { tokens } from '../tokens.generated'
import { TopBannerAnchor } from './top-banner'

/** Entrée depuis le coin bas droit, avec un léger dépassement ; sortie brève, sans rebond. */
const ENTER = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 16 }, { scale: 0.9 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }], easing: Easing.bezier(0.2, 0.9, 0.3, 1.25) },
}).duration(280)
const EXIT = new Keyframe({
  0: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
  100: { opacity: 0, transform: [{ translateY: 12 }, { scale: 0.94 }], easing: Easing.in(Easing.quad) },
}).duration(140)

/**
 * Emplacement flottant d'un écran, en bas à droite. Toujours monté : ce qu'il montre entre et sort en mouvement.
 * `bottom` est la marge sous l'élément (barre d'onglets ou safe area). Sa taille ne dépend pas de ce qu'il montre :
 * un emplacement qui se viderait replierait l'élément sortant dans le coin.
 */
export function FloatingSlot({ bottom, children }: { bottom: number; children: ReactNode }) {
  return (
    <TopBannerAnchor
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: tokens.space[5],
        right: tokens.space[5],
        bottom: tokens.space[5] + bottom,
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
    </TopBannerAnchor>
  )
}
