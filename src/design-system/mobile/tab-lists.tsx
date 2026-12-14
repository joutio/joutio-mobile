import { SectionList } from 'react-native'
import { createTabList, TabFlatList, TabScrollView as NativeTabScrollView } from 'react-native-collapsible-tabs-native'
import { Skeleton } from '../primitives/skeleton'
import { tokens } from '../tokens.generated'
import { withActivePageScrollsToTop } from './tab-page'

/**
 * Listes d'un onglet : à utiliser **directement** comme contenu de `tabs[].content`. Chacune est virtualisée et
 * décalée sous l'en-tête (`react-native-collapsible-tabs-native`, qui replie l'en-tête en natif).
 */
export const TabList = withActivePageScrollsToTop(TabFlatList) as typeof TabFlatList
export const TabSectionList = withActivePageScrollsToTop(createTabList(SectionList)) as typeof SectionList
export const TabScrollView = withActivePageScrollsToTop(NativeTabScrollView)

/** Page en attente (entrée ou avant activation) : squelettes génériques, décalés sous l'en-tête comme une vraie page. */
export function TabSkeleton() {
  return (
    <TabScrollView scrollEnabled={false} contentContainerStyle={{ gap: tokens.space[4], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2] }}>
      <Skeleton shape="row" />
      <Skeleton shape="card" />
      <Skeleton shape="card" />
    </TabScrollView>
  )
}
