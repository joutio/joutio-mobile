import { createContext, useContext, type ComponentType } from 'react'
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native'
import type { SharedValue } from 'react-native-reanimated'

/**
 * Page d'onglets visible ou non. iOS ne fait remonter en haut au toucher de la barre d'état que si **un seul**
 * défilement de l'écran l'accepte (`scrollsToTop`) : les pages cachées du pager le refusent.
 */
export const TabPageActiveContext = createContext(true)

/** Doigt qui fait défiler une page : le tiré pour rafraîchir ne vibre que sous le doigt (`usePullHaptics`). */
export const PullDragContext = createContext<SharedValue<boolean> | null>(null)

/** Vrai quand la page d'onglets qui contient l'appelant est affichée : seules les pages entrante et sortante se rendent. */
export function useTabPageActive() {
  return useContext(TabPageActiveContext)
}

type DragProps = {
  onScrollBeginDrag?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void
  onScrollEndDrag?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void
}

/**
 * Défilement de page d'onglets qui n'accepte `scrollsToTop` que sur la page visible.
 */
export function withActivePageScrollsToTop<P extends { scrollsToTop?: boolean }>(List: ComponentType<P>) {
  const Wrapped = (props: P) => {
    const active = useContext(TabPageActiveContext)
    const dragging = useContext(PullDragContext)
    const own = props as P & DragProps
    const drag: DragProps = dragging
      ? {
          onScrollBeginDrag: (event) => {
            dragging.value = true
            own.onScrollBeginDrag?.(event)
          },
          onScrollEndDrag: (event) => {
            dragging.value = false
            own.onScrollEndDrag?.(event)
          },
        }
      : {}
    return <List {...props} {...drag} scrollsToTop={active && props.scrollsToTop !== false} />
  }
  Wrapped.displayName = `ActivePage(${List.displayName ?? List.name ?? 'List'})`
  return Wrapped as ComponentType<P>
}
