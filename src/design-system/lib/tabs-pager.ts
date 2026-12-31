import { useImperativeHandle, useRef, type Ref } from 'react'
import type { CollapsibleTabsRef } from 'react-native-collapsible-tabs-native'
import { useEvent, useSharedValue, type SharedValue } from 'react-native-reanimated'

/**
 * Ref des onglets natifs, gardée par le conteneur et transmise à l'écran (`tabsRef`). Un saut sans animation n'émet aucun
 * défilement du pager : la position (`usePagerPosition`) est posée ici, pour que l'indicateur le suive.
 */
export function useForwardedTabsRef(position: SharedValue<number>, tabsRef?: Ref<CollapsibleTabsRef>) {
  const inner = useRef<CollapsibleTabsRef>(null)
  useImperativeHandle(tabsRef, () => ({
    scrollToTop: (options) => inner.current?.scrollToTop(options),
    setIndex: (index, options) => {
      if (options?.animated === false) position.value = index
      inner.current?.setIndex(index, options)
    },
    collapse: (options) => inner.current?.collapse(options),
    expand: (options) => inner.current?.expand(options),
  }))
  return inner
}

/** Position du pager (fractionnaire pendant le balayage), suivie sur le thread UI. */
export function usePagerPosition(initialIndex: number) {
  const position = useSharedValue(initialIndex)
  const onPageScroll = useEvent<{ position: number; offset: number }>(
    (event) => {
      'worklet'
      position.value = event.position + event.offset
    },
    ['topPageScroll', 'onPageScroll'],
  )
  return { position, onPageScroll }
}

/** Publie dans `offset` le défilement de la page active, sur le thread UI. */
export function useScrollOffsetEvent(offset: SharedValue<number>) {
  return useEvent<{ offset: number }>(
    (event) => {
      'worklet'
      offset.value = event.offset
    },
    ['topScrollOffsetChange', 'onScrollOffsetChange'],
  )
}
