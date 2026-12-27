import { ScreenHeadContext, ScreenHeadSpacer } from './morphing-header'
import { memo, useContext, useEffect, useCallback, useMemo, useState, type ReactNode, type Ref } from 'react'
import { View } from 'react-native'
import { CollapsibleTabView, type CollapsibleTabsRef, type Route } from 'react-native-collapsible-tabs-native'
import { useAnimatedReaction, useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { Segmented } from '../atoms/segmented'
import { ProgressiveBlur } from '../atoms/progressive-blur'
import { BLUR_TAIL, edgeCoverage } from '../lib/scroll-edge'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { HorizontalGestureContext } from '../lib/horizontal-gesture'
import { usePageRefresh } from './page-refresh'
import { PullIndicator } from './pull-to-refresh'
import { ScrollToTopPill } from '../molecules/scroll-to-top-pill'
import { TabPageActiveContext } from '../lib/tab-page'
import { useBottomInset } from '../lib/tab-bar-inset'
import { FloatingSlot } from '../atoms/floating-slot'
import { useForwardedTabsRef, usePagerPosition, useScrollOffsetEvent } from '../lib/tabs-pager'

export interface TabsScrollPage<T extends string> {
  value: T
  label: string
  /** Pastille de l'onglet (`Segmented`). */
  badge?: number
  /** `TabScrollView`, `TabList` ou `TabSectionList` (décalés sous l'en-tête). */
  content: ReactNode
}

export interface TabsScrollViewProps<T extends string> {
  /** En tête, défile et se replie au-dessus des onglets (bonjour, statut). */
  intro?: ReactNode
  pages: readonly TabsScrollPage<T>[]
  /** Nom accessible de la barre d'onglets. */
  label: string
  /**
   * Onglet affiché, piloté par l'écran. Sans `value`, l'onglet vit ici (`initialValue`) : changer d'onglet ne rend pas
   * de nouveau l'écran, seulement les pages entrante et sortante. Un écran qui doit changer d'onglet lui-même passe par
   * `tabsRef.setIndex`.
   */
  value?: T
  /** Onglet de départ, sans `value`. Le premier par défaut. */
  initialValue?: T
  onChange?: (value: T) => void
  /** Vrai une fois l'en-tête replié et les onglets collés (titre compact dans la barre de l'écran). */
  onStuckChange?: (stuck: boolean) => void
  tabsRef?: Ref<CollapsibleTabsRef>
  /** Reçoit le défilement de la page active (négatif au tiré), sur le thread UI : animations liées au repli. */
  scroll?: SharedValue<number>
  /** Tiré vers le bas en haut de page : recharge toute la page. Le spinner reste jusqu'à la fin de la promesse. */
  onRefresh?: () => Promise<unknown> | void
  /** Pastille « Haut de page » sous les onglets collés (`ScrollToTopPill`). Active par défaut. */
  scrollToTopPill?: boolean
  /** `FloatingButton` en bas à droite ; en fonction, reçoit l'onglet affiché. La page réserve `FLOATING_CLEARANCE`. */
  floating?: ReactNode | ((tab: T) => ReactNode)
  /** Onglets trop nombreux pour la largeur : la barre défile et suit la page (éditeur d'avatar). */
  scrollableTabs?: boolean
}
/** Page mémorisée : seules les pages entrante et sortante se rendent à un changement d'onglet. */
const TabScene = memo(function TabScene({ content, active }: { content: ReactNode; active: boolean }) {
  return <TabPageActiveContext.Provider value={active}>{content}</TabPageActiveContext.Provider>
})

/**
 * Onglets à balayer (`TabsScrollView` du lab) : `Segmented` collé sous la barre de l'écran, contenu qu'on balaie d'un
 * onglet à l'autre, chaque page avec son propre défilement. Repli de l'en-tête natif (même moteur que
 * `CollapsibleTabsScreen`) ; l'indicateur suit le doigt.
 */
export function TabsScrollView<T extends string>({
  intro,
  pages,
  label,
  value: controlled,
  initialValue,
  onChange,
  onStuckChange,
  tabsRef,
  scroll,
  onRefresh,
  scrollToTopPill = true,
  scrollableTabs = false,
  floating,
}: TabsScrollViewProps<T>) {
  const bottomInset = useBottomInset()
  const { colors } = useTheme()
  const [own, setOwn] = useState<T | undefined>(initialValue)
  const value = controlled ?? own ?? (pages[0]?.value as T)
  const floatingContent = typeof floating === 'function' ? floating(value) : floating
  const select = useCallback(
    (next: T) => {
      setOwn(next)
      onChange?.(next)
    },
    [onChange],
  )
  const refresh = usePageRefresh(onRefresh)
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
  const index = Math.max(
    0,
    pages.findIndex((page) => page.value === value),
  )
  const routes: Route[] = pages.map((page) => ({ key: page.value, title: page.label }))
  const [headerHeight, setHeaderHeight] = useState(0)
  const [tabBarHeight, setTabBarHeight] = useState(0)
  const inner = useForwardedTabsRef(tabsRef)
  const ownScroll = useSharedValue(0)
  // Sous la barre d'un `Screen`, les pages passent sous elle : l'en-tête lui réserve sa place, les onglets se collent
  // sous elle (`headerMinHeight`) et le défilement des pages replie le grand titre.
  const head = useContext(ScreenHeadContext)
  const barHeight = head?.bar ?? 0
  const offset = scroll ?? head?.scrollY ?? ownScroll
  // Contenu passé sous les onglets collés.
  const coverage = useDerivedValue(() => (headerGeometry.value.measured ? edgeCoverage(offset.value - headerGeometry.value.collapsibleHeight) : 0))
  // Le débord du flou de la barre se retire à mesure que les onglets la rejoignent : ils ne passent pas dessous.
  const tail = head?.tail
  useAnimatedReaction(
    () => {
      const geometry = headerGeometry.value
      return geometry.measured ? Math.min(BLUR_TAIL, Math.max(0, geometry.collapsibleHeight - offset.value)) : BLUR_TAIL
    },
    (next) => {
      if (tail) tail.value = next
    },
  )
  useEffect(
    () => () => {
      if (tail) tail.value = BLUR_TAIL
    },
    [tail],
  )
  const { position, onPageScroll } = usePagerPosition(index)
  const onScrollOffsetChange = useScrollOffsetEvent(offset)

  return (
    <HorizontalGestureContext.Provider value={horizontalGesture}>
      <View style={{ flex: 1 }}>
        <View style={{ flex: 1 }}>
          {/* Les listes des pages publient leur défilement par le pager, pas au grand titre. */}
          <ScreenHeadContext.Provider value={null}>
            <CollapsibleTabView
              ref={inner}
              navigationState={{ index, routes }}
              onIndexChange={(next) => {
                const page = pages[next]
                if (page) select(page.value)
              }}
              renderScene={({ route }) => <TabScene active={route.key === value} content={pages.find((page) => page.value === route.key)?.content ?? null} />}
              renderHeader={() => (
                <View style={{ backgroundColor: colors.bg }} onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}>
                  {head && (
                    <ScreenHeadContext.Provider value={head}>
                      <ScreenHeadSpacer />
                    </ScreenHeadContext.Provider>
                  )}
                  {intro}
                </View>
              )}
              renderTabBar={() => (
                <View
                  // Déborde d'1 pt sur l'en-tête (dessinée après lui) : la hauteur fractionnaire de l'en-tête laisse sinon une
                  // rangée de pixels transparente entre les deux, par où la page transparaît sous les onglets collés.
                  style={{
                    marginTop: -1,
                    paddingHorizontal: tokens.space[5],
                    paddingTop: tokens.space[3] + 1,
                    paddingBottom: tokens.space[3],
                  }}
                  onLayout={(event) => setTabBarHeight(event.nativeEvent.layout.height)}
                >
                  <ProgressiveBlur height={tabBarHeight} coverage={coverage} fade={BLUR_TAIL} />
                  <Segmented tabs label={label} options={pages} value={value} position={position} scrollable={scrollableTabs} onChange={select} />
                </View>
              )}
              // Collés dès que l'en-tête est entièrement replié.
              collapseThreshold={Math.max(1, headerHeight - barHeight - 1)}
              headerMinHeight={barHeight}
              onCollapsedChange={onStuckChange}
              onPageScroll={onPageScroll}
              onScrollOffsetChange={onScrollOffsetChange}
              {...refresh.tabProps}
              lazy
            />
          </ScreenHeadContext.Provider>
        </View>
        {/* Sous le bloc d'en-tête et ses onglets, qui ne bougent pas : seule la page se tire et se retient. */}
        {onRefresh && <PullIndicator pull={refresh.pull} refreshing={refresh.refreshing} top={headerHeight + tabBarHeight} scroll={offset} />}
        <FloatingSlot bottom={bottomInset}>{floatingContent}</FloatingSlot>
        {scrollToTopPill && (
          <ScrollToTopPill scroll={offset} top={barHeight + tabBarHeight + tokens.space[2]} onPress={() => inner.current?.scrollToTop({ animated: true })} />
        )}
      </View>
    </HorizontalGestureContext.Provider>
  )
}
