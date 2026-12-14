import { StickyHeaderContext } from './sticky-header'
import { useCallback, useContext, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import { View } from 'react-native'
import { CollapsibleTabView, type CollapsibleTabsRef, type Route } from 'react-native-collapsible-tabs-native'
import { useAnimatedReaction, useDerivedValue, useEvent, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { JoutioTabs } from '../primitives/joutio-tabs'
import { headerSeparators } from './header-geometry'
import { HeaderSeparator } from './header-separator'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { ScrollEdgeContext } from './scroll-edge'
import { HorizontalGestureContext } from './horizontal-gesture'
import { usePageRefresh } from './page-refresh'
import { ScrollToTopPill } from './scroll-to-top-pill'
import { ActiveTabContext, TabRefreshContext, TabScene, useTabActivation, useTabRefreshRegistry } from './tab-page'
import { TabSkeleton } from './tab-lists'

export interface TabsScrollPage<T extends string> {
  value: T
  label: string
  /** `TabScrollView`, `TabList` ou `TabSectionList` (décalés sous l'en-tête). */
  content: ReactNode
}

export interface TabsScrollViewProps<T extends string> {
  /** Défile et se replie au-dessus des onglets (bonjour, statut). */
  header?: ReactNode
  pages: readonly TabsScrollPage<T>[]
  /** Nom accessible de la barre d'onglets. */
  label: string
  /** Onglet ouvert au montage (le premier par défaut) : l'état d'onglet reste interne, l'écran parent ne re-rend pas. */
  initialValue?: T
  /** Notifié quand l'onglet posé change : effet de bord only, ne pas y garder l'état d'onglet. */
  onTabChange?: (value: T) => void
  /** Vrai une fois l'en-tête replié et les onglets collés (titre compact dans la barre de l'écran). */
  onStuckChange?: (stuck: boolean) => void
  /** `false` : la barre d'onglets défile avec l'en-tête au lieu de se coller en haut. */
  pinned?: boolean
  tabsRef?: Ref<CollapsibleTabsRef>
  /** Reçoit le défilement de la page active (négatif au tiré), sur le thread UI : animations liées au repli. */
  scroll?: SharedValue<number>
  /** Tiré vers le bas en haut de page : recharge l'en-tête puis les lectures déclarées par les onglets visités. */
  onRefresh?: () => Promise<unknown> | void
  /** `false` : pas de tiré pour rafraîchir sur cet écran (défaut vrai). */
  refreshable?: boolean
  /** Pastille « Haut de page » sous les onglets collés (`ScrollToTopPill`). Active par défaut. */
  scrollToTopPill?: boolean
  /** Onglets trop nombreux pour la largeur : la barre défile et suit la page (éditeur d'avatar). */
  scrollableTabs?: boolean
}
/**
 * Onglets à balayer (`TabsScrollView` du lab) : `JoutioTabs` collé sous la barre de l'écran, contenu qu'on balaie d'un
 * onglet à l'autre, chaque page avec son propre défilement. Repli de l'en-tête natif (même moteur que
 * `CollapsibleTabsScreen`) ; l'indicateur suit le doigt. Le contenu d'une page ne monte qu'à sa première activation
 * (pager posé), puis reste monté.
 */
export function TabsScrollView<T extends string>({
  header,
  pages,
  label,
  initialValue,
  onTabChange,
  onStuckChange,
  pinned = true,
  tabsRef,
  scroll,
  onRefresh,
  refreshable = true,
  scrollToTopPill = true,
  scrollableTabs = false,
}: TabsScrollViewProps<T>) {
  const { colors } = useTheme()
  const registry = useTabRefreshRegistry()
  const refreshAll = useCallback(async () => {
    await Promise.all([Promise.resolve(onRefresh?.()), registry.refresh()])
  }, [onRefresh, registry])
  const refresh = usePageRefresh(refreshable ? refreshAll : undefined)
  const headerGeometry = refresh.header
  // Le pager est arbitré nativement par la lib (un rail enfant possède le geste horizontal, y compris incliné ou en
  // bout de liste). Ce contexte ne sert qu'au `DragToLoadMore`, pour qu'il ne vole pas le geste du rail.
  const owned = useSharedValue(false)
  const claim = useCallback(() => {
    owned.value = true
  }, [owned])
  const release = useCallback(() => {
    owned.value = false
  }, [owned])
  const horizontalGesture = useMemo(() => ({ owned, claim, release }), [owned, claim, release])
  const firstIndex = Math.max(
    0,
    pages.findIndex((page) => page.value === initialValue),
  )
  const routes: Route[] = pages.map((page) => ({ key: page.value, title: page.label }))
  const headerSticky = useContext(StickyHeaderContext)
  useEffect(
    () => () => {
      if (headerSticky) {
        headerSticky.docking.value = 0
        headerSticky.offset.value = 0
      }
    },
    [headerSticky],
  )
  const [headerHeight, setHeaderHeight] = useState(0)
  const [tabBarHeight, setTabBarHeight] = useState(0)
  const inner = useRef<CollapsibleTabsRef>(null)
  const ownScroll = useSharedValue(0)
  const offset = scroll ?? ownScroll
  const separators = useDerivedValue(() => headerSeparators(headerGeometry.value, offset.value, pinned))
  const bottomSeparator = useDerivedValue(() => separators.value.bottom)
  useAnimatedReaction(
    () => separators.value,
    (value) => {
      if (headerSticky) {
        headerSticky.docking.value = value.docking
        headerSticky.offset.value = value.offset
      }
    },
  )
  const position = useSharedValue(firstIndex)
  const { index, activeIndex, select, settle } = useTabActivation(firstIndex, position)
  useImperativeHandle(tabsRef, () => ({
    scrollToTop: (options) => inner.current?.scrollToTop(options),
    setIndex: (value, options) => {
      if (value < 0 || value >= pages.length) return
      if (options?.animated === false) {
        inner.current?.setIndex(value, options)
        settle(value)
      } else select(value)
    },
    collapse: (options) => inner.current?.collapse(options),
    expand: (options) => inner.current?.expand(options),
  }))
  const onPageScroll = useEvent<{ position: number; offset: number }>(
    (event) => {
      'worklet'
      position.value = event.position + event.offset
    },
    ['topPageScroll', 'onPageScroll'],
  )
  const onScrollOffsetChange = useEvent<{ offset: number }>(
    (event) => {
      'worklet'
      offset.value = event.offset
    },
    ['topScrollOffsetChange', 'onScrollOffsetChange'],
  )

  const activePage = pages[activeIndex]
  const [mounted, setMounted] = useState<ReadonlySet<string>>(() => new Set())
  if (activePage && !mounted.has(activePage.value)) {
    const next = new Set(mounted)
    next.add(activePage.value)
    setMounted(next)
  }
  const announced = useRef(activeIndex)
  const pagesRef = useRef(pages)
  pagesRef.current = pages
  const onTabChangeRef = useRef(onTabChange)
  onTabChangeRef.current = onTabChange
  useEffect(() => {
    if (announced.current === activeIndex) return
    announced.current = activeIndex
    const page = pagesRef.current[activeIndex]
    if (page) onTabChangeRef.current?.(page.value)
  }, [activeIndex])

  return (
    <TabRefreshContext.Provider value={registry}>
      <ActiveTabContext.Provider value={activePage?.value}>
        <HorizontalGestureContext.Provider value={horizontalGesture}>
          <ScrollEdgeContext.Provider value={null}>
            <View style={{ flex: 1 }}>
              <CollapsibleTabView
                ref={inner}
                navigationState={{ index, routes }}
                onIndexChange={settle}
                renderScene={({ route }) => {
                  const pageIndex = pages.findIndex((page) => page.value === route.key)
                  return (
                    <TabScene active={pageIndex >= 0 && pageIndex === activeIndex} mounted={mounted.has(route.key)} fallback={<TabSkeleton />}>
                      {pageIndex >= 0 ? (pages[pageIndex]?.content ?? null) : null}
                    </TabScene>
                  )
                }}
                renderHeader={() => (
                  <View style={{ backgroundColor: colors.bg }} onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}>
                    {header}
                  </View>
                )}
                renderTabBar={() => (
                  <View
                    // Déborde d'1 pt sur l'en-tête (dessinée après lui) : la hauteur fractionnaire de l'en-tête laisse sinon une
                    // rangée de pixels transparente entre les deux, par où la page transparaît sous les onglets collés.
                    style={{
                      backgroundColor: colors.bg,
                      marginTop: -1,
                      paddingHorizontal: tokens.space[5],
                      paddingTop: tokens.space[3] + 1,
                      paddingBottom: tokens.space[3],
                    }}
                    onLayout={(event) => setTabBarHeight(event.nativeEvent.layout.height)}
                  >
                    <JoutioTabs
                      label={label}
                      options={pages}
                      value={(pages[index]?.value ?? pages[0]?.value ?? '') as T}
                      position={position}
                      scrollable={scrollableTabs}
                      onChange={(value) => {
                        const next = pages.findIndex((page) => page.value === value)
                        if (next < 0) return
                        if (next === index) inner.current?.scrollToTop()
                        else select(next)
                      }}
                    />
                    <HeaderSeparator progress={bottomSeparator} />
                  </View>
                )}
                // Collés dès que l'en-tête est entièrement replié.
                collapseThreshold={Math.max(1, headerHeight - 1)}
                onCollapsedChange={onStuckChange}
                pinTabBar={pinned}
                onPageScroll={onPageScroll}
                onScrollOffsetChange={onScrollOffsetChange}
                {...refresh.tabProps}
                lazy
              />
              {scrollToTopPill && pinned && (
                <ScrollToTopPill scroll={offset} top={tabBarHeight + tokens.space[2]} onPress={() => inner.current?.scrollToTop({ animated: true })} />
              )}
            </View>
          </ScrollEdgeContext.Provider>
        </HorizontalGestureContext.Provider>
      </ActiveTabContext.Provider>
    </TabRefreshContext.Provider>
  )
}
