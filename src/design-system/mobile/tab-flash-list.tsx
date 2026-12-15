import { FlashList, type FlashListProps, type FlashListRef } from '@shopify/flash-list'
import type { Ref } from 'react'
import { TabLoadMoreScrollView } from './drag-to-load-more'

/**
 * Liste virtualisée d'une page d'onglets (`TabsScrollView`, `CollapsibleTabsScreen`) : FlashList sur le défilement des
 * onglets repliables, qui la décale sous l'en-tête, finit au-dessus de la barre d'onglets et partage son nœud natif
 * avec `DragToLoadMore`. Seules les lignes visibles sont montées : une liste non bornée ne coûte pas plus à
 * l'ouverture de son onglet qu'une page d'écran. Jamais dans une feuille (`MobileSheet`) : FlashList y est mesurée à
 * 0 de haut.
 */
export function TabFlashList<T>({ style, ...props }: FlashListProps<T> & { ref?: Ref<FlashListRef<T>> }) {
  return <FlashList {...props} renderScrollComponent={TabLoadMoreScrollView} style={[{ flex: 1 }, style]} />
}
