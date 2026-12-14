import { Image } from 'expo-image'
import { BottomBarBackground } from './glass'
import { TopBannerFrame, useScreenTopInset } from './top-banner'
import { memo, useCallback, useContext, useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react'
import { StyleSheet, View } from 'react-native'
import { CollapsibleTabView, type CollapsibleTabsRef, type Route } from 'react-native-collapsible-tabs-native'
import { BottomTabBarHeightContext } from 'expo-router/js-tabs'
import Animated, { useAnimatedReaction, useAnimatedStyle, useDerivedValue, useEvent, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useReducedMotion } from '../motion'
import { JoutioTabs } from '../primitives/joutio-tabs'
import { Text } from '../primitives/text'
import { OfficialBadge } from '../brand/premium-badge'
import { PlayerName } from '../primitives/player-name'
import { alpha } from '../theme/color'
import { HAIRLINE } from '../theme/hairline'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { TOP_BAR_HEIGHT } from './mobile-top-bar'
import { compactHeaderEdge, headerSeparators } from './header-geometry'
import { HeaderSeparator } from './header-separator'
import { usePageRefresh } from './page-refresh'
import { useTransitionDone } from './use-transition-done'
import { ScrollToTopPill } from './scroll-to-top-pill'
import { ActiveTabContext, TabRefreshContext, TabScene, useTabActivation, useTabRefreshRegistry } from './tab-page'
import { TabSkeleton } from './tab-lists'
import { CompactBarRow, compactBarProgress, HERO_HEIGHT, heroImageTransform, heroTitleOpacity, ParallaxProgressProvider } from './parallax-screen'

export type { CollapsibleTabsRef }
export { TabList, TabScrollView, TabSkeleton, TabSectionList } from './tab-lists'

export interface CollapsibleTab<T extends string> {
  value: T
  label: string
  /** `TabList`, `TabSectionList` ou `TabScrollView`. */
  content: ReactNode
}

export interface CollapsibleTabsScreenProps<T extends string> {
  /** Hauteur de bannière (320 par défaut). */
  heroHeight?: number
  /** Absente : fond uni, pour une bannière facultative. */
  image?: string | number
  title: string
  /** Joueur Premium (Profil, Fiche joueur) : `PremiumBadge` après le titre, sur l'image et dans la barre compacte. */
  premium?: boolean
  /** Sujet officiel (fiche sujet) : `OfficialBadge` après le titre. */
  official?: boolean
  /** Au-dessus du titre, par exemple la catégorie. */
  eyebrow?: ReactNode
  /** Titre centré sur l'image, pour une identité plutôt qu'un sujet. */
  centered?: boolean
  /** `false` sur un onglet, qui n'a pas d'écran précédent. */
  back?: boolean
  onBack?: () => void
  /**
   * Actions de droite (`ParallaxIconButton`), visibles sur l'image comme sur la barre. En fonction, reçoit `docked` :
   * vrai quand les actions principales de l'intro (`dockAt`) sont passées sous la barre, qui prend leur relais.
   */
  right?: ReactNode | ((docked: boolean) => ReactNode)
  /** Distance (pt) du haut de l'intro au bas de ses actions principales : au-delà, `right` reçoit `docked`. */
  dockAt?: number
  /** Titre à gauche dans la barre compacte, pour laisser la place à plusieurs actions. */
  barTitleStart?: boolean
  /** Barre fixe en bas de l'écran, au-dessus de la barre d'onglets (ligne du joueur dans un classement). */
  bottomBar?: ReactNode | ((activeTab: T | undefined) => ReactNode)
  /** Sous l'image : défile avec elle (statistiques, actions principales). */
  intro?: ReactNode
  tabs: readonly CollapsibleTab<T>[]
  /** Nom accessible de la barre d'onglets. */
  tabsLabel: string
  initialTab?: T
  /** Notifié quand l'onglet posé change : effet de bord only, ne pas y garder l'état d'onglet. */
  onTabChange?: (value: T) => void
  /** Bouton flottant, en bas à droite ; en fonction, reçoit l'onglet posé. */
  floating?: ReactNode | ((activeTab: T | undefined) => ReactNode)
  tabsRef?: Ref<CollapsibleTabsRef>
  /** Tiré vers le bas : recharge toute la page (en-tête et onglets). Le spinner reste jusqu'à la fin de la promesse. */
  onRefresh?: () => Promise<unknown> | void
}

const INTRO_PADDING_TOP = tokens.space[2]

interface HeroProps {
  heroHeight: number
  image?: string | number
  title: string
  premium?: boolean
  /** Sujet officiel (fiche sujet) : `OfficialBadge` après le titre. */
  official?: boolean
  eyebrow?: ReactNode
  centered?: boolean
  intro?: ReactNode
  /** Défilement de la liste active (négatif au tiré), lu sur le thread UI. */
  scroll: SharedValue<number>
  /** Android : traction en haut de page (`useOverscrollStretch`), lue comme un défilement négatif pour le zoom. */
  pull: SharedValue<number>
  /** Début et durée du passage du titre sous la barre compacte, mesurés. */
  titleStart: SharedValue<number>
  titleLength: SharedValue<number>
  barHeight: number
}

/** Image en parallaxe et titre qui s'efface : l'en-tête que le natif replie. */
const Hero = memo(function Hero({
  heroHeight,
  image,
  title,
  premium = false,
  official = false,
  eyebrow,
  centered,
  intro,
  scroll,
  pull,
  titleStart,
  titleLength,
  barHeight,
}: HeroProps) {
  const { colors } = useTheme()
  const reduced = useReducedMotion()
  const imageStyle = useAnimatedStyle(() => ({ transform: heroImageTransform(scroll.value - pull.value, reduced, heroHeight) }))
  const titleStyle = useAnimatedStyle(() => ({ opacity: heroTitleOpacity(scroll.value, titleStart.value, titleLength.value) }))

  return (
    <View style={{ backgroundColor: colors.bg }}>
      {/* Découpe qui déborde vers le haut (comme ParallaxScreen) : au tiré, le natif descend l'en-tête et l'image
          zoomée couvre l'espace libéré au-dessus, au lieu d'être coupée au bord de la bannière. */}
      <View style={{ marginTop: -heroHeight * 4, paddingTop: heroHeight * 4, overflow: 'hidden' }}>
        <View style={{ height: heroHeight, backgroundColor: colors.surface }} accessible accessibilityRole="header" accessibilityLabel={title}>
          {image !== undefined && (
            <Animated.View style={[StyleSheet.absoluteFill, imageStyle]}>
              <Image source={image} contentFit="cover" style={StyleSheet.absoluteFill} />
            </Animated.View>
          )}
          <View
            style={[StyleSheet.absoluteFill, { experimental_backgroundImage: `linear-gradient(to top, ${colors.bg}, ${alpha(colors.bg, 0.4)}, transparent)` }]}
          />
          <Animated.View
            onLayout={(event) => {
              const { y, height } = event.nativeEvent.layout
              titleStart.value = y - barHeight
              titleLength.value = height
            }}
            style={[
              {
                position: 'absolute',
                left: tokens.space[5],
                right: tokens.space[5],
                bottom: tokens.space[4],
                // Identité centrée (Profil, Fiche joueur) : l'avatar porte un cadre de rang qui déborde de son cercle ;
                // l'écart le décolle du pseudonyme (2026-11-12). Sinon, un sur-titre texte reste au plus près.
                gap: centered ? tokens.space[6] : tokens.space[2],
                alignItems: centered ? 'center' : 'flex-start',
              },
              titleStyle,
            ]}
          >
            {eyebrow}
            {premium ? (
              <PlayerName name={title} premium badgeSize={22} variant="title1" justify={centered ? 'center' : 'flex-start'} />
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] }}>
                <Text variant="title1" align={centered ? 'center' : 'left'} style={{ flexShrink: 1 }}>
                  {title}
                </Text>
                {official && <OfficialBadge size={22} />}
              </View>
            )}
          </Animated.View>
        </View>
      </View>
      {intro && <View style={{ paddingHorizontal: tokens.space[5], paddingTop: INTRO_PADDING_TOP, paddingBottom: tokens.space[4] }}>{intro}</View>}
    </View>
  )
})

/**
 * Écran à en-tête image **avec onglets** (Fiche sujet, Profil, Fiche joueur) : l'en-tête se replie en barre
 * compacte, les onglets restent collés dessous, chaque onglet a sa propre liste virtualisée et garde sa position.
 *
 * Le repli est **natif** (UIKit / ViewPager2) : l'en-tête et la liste bougent dans la même frame. Reanimated ne
 * pilote que ce qui vit dans l'en-tête (parallaxe, fondu du titre) et la barre compacte, posée par-dessus : elle ne
 * fait que s'opacifier, sans jamais compenser une translation. Onglets montés à la demande ; balayage entre onglets ;
 * l'indicateur suit le doigt ; toucher l'onglet actif remonte sa liste en haut.
 */
export function CollapsibleTabsScreen<T extends string>({
  tabs,
  tabsLabel,
  initialTab,
  onTabChange,
  floating,
  tabsRef,
  onRefresh,
  title,
  heroHeight = HERO_HEIGHT,
  back = true,
  onBack,
  right,
  dockAt,
  barTitleStart = false,
  bottomBar,
  ...hero
}: CollapsibleTabsScreenProps<T>) {
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  // Dans un onglet, la barre d'onglets porte déjà la zone sûre du bas.
  const inTabs = useContext(BottomTabBarHeightContext) !== undefined
  const bottomInset = inTabs ? 0 : insets.bottom
  // Sous la bande du haut, la barre compacte n'a plus de safe area à couvrir.
  const barHeight = useScreenTopInset() + TOP_BAR_HEIGHT
  const registry = useTabRefreshRegistry()
  // Tiré vers le bas : l'en-tête (prop `onRefresh`) puis les lectures déclarées par les onglets visités.
  const refreshAll = useCallback(async () => {
    await Promise.all([Promise.resolve(onRefresh?.()), registry.refresh()])
  }, [onRefresh, registry])
  const refresh = usePageRefresh(onRefresh ? refreshAll : undefined)
  const headerGeometry = refresh.header
  // L'écran s'ouvre tout de suite : en-tête et onglets d'abord, contenu des pages après l'animation d'entrée.
  const ready = useTransitionDone()
  const [tabBarHeight, setTabBarHeight] = useState(0)

  const firstIndex = Math.max(
    0,
    tabs.findIndex((tab) => tab.value === initialTab),
  )
  // Défilement de la liste active et position du pager, lus depuis le callback natif, sur le thread UI.
  const scroll = useSharedValue(0)
  // Android : le tiré en haut de page zoome l'image (le natif borne le défilement à 0).
  const position = useSharedValue(firstIndex)
  // Onglet sélectionné (barre) et onglet posé (contenu actif, après l'animation du pager).
  const { index, activeIndex, select, settle } = useTabActivation(firstIndex, position)
  const routes: Route[] = tabs.map((tab) => ({ key: tab.value, title: tab.label }))
  const inner = useRef<CollapsibleTabsRef>(null)
  useImperativeHandle(tabsRef, () => ({
    scrollToTop: (options) => inner.current?.scrollToTop(options),
    setIndex: (value, options) => {
      if (value < 0 || value >= tabs.length) return
      if (options?.animated === false) {
        inner.current?.setIndex(value, options)
        settle(value)
      } else select(value)
    },
    collapse: (options) => inner.current?.collapse(options),
    expand: (options) => inner.current?.expand(options),
  }))
  const onScrollOffsetChange = useEvent<{ offset: number }>(
    (event) => {
      'worklet'
      scroll.value = event.offset
    },
    ['topScrollOffsetChange', 'onScrollOffsetChange'],
  )
  const onPageScroll = useEvent<{ position: number; offset: number }>(
    (event) => {
      'worklet'
      position.value = event.position + event.offset
    },
    ['topPageScroll', 'onPageScroll'],
  )

  // Courbes partagées avec ParallaxScreen (Parallax Header de Reacticx). Position du titre dans l'image, mesurée :
  // la barre prend le relais au moment exact où il passe dessous.
  const titleStart = useSharedValue(heroHeight - barHeight)
  const titleLength = useSharedValue(56)
  const progress = useDerivedValue(() => compactBarProgress(scroll.value, titleStart.value, titleLength.value))
  const separators = useDerivedValue(() => headerSeparators(headerGeometry.value, scroll.value))
  const topSeparator = useDerivedValue(() => compactHeaderEdge(progress.value) * separators.value.top)
  const bottomSeparator = useDerivedValue(() => compactHeaderEdge(progress.value) * separators.value.bottom)
  const opaque = useAnimatedStyle(() => ({ opacity: progress.value }))

  // Actions principales passées sous la barre : ses icônes prennent le relais (`right(docked)`).
  const [docked, setDocked] = useState(false)
  const [bottomBarHeight, setBottomBarHeight] = useState(0)
  const dockLine = dockAt === undefined ? Infinity : heroHeight + INTRO_PADDING_TOP + dockAt - barHeight
  useAnimatedReaction(
    () => scroll.value > dockLine,
    (next, previous) => {
      if (next !== previous) scheduleOnRN(setDocked, next)
    },
    [dockLine],
  )
  const rightContent = typeof right === 'function' ? right(docked) : right
  const statusScrim = useAnimatedStyle(() => ({ opacity: 1 - progress.value }))

  const activeTab = tabs[activeIndex]
  // Une fois activée, une page reste montée : position de défilement et données conservées.
  const [mounted, setMounted] = useState<ReadonlySet<string>>(() => new Set())
  const wanted = ready ? activeTab?.value : undefined
  if (wanted && !mounted.has(wanted)) {
    const next = new Set(mounted)
    next.add(wanted)
    setMounted(next)
  }
  // Notifié une fois l'onglet posé, sans provoquer de rendu de l'écran parent.
  const announced = useRef(activeIndex)
  const tabsRefLatest = useRef(tabs)
  tabsRefLatest.current = tabs
  const onTabChangeRef = useRef(onTabChange)
  onTabChangeRef.current = onTabChange
  useEffect(() => {
    if (announced.current === activeIndex) return
    announced.current = activeIndex
    const tab = tabsRefLatest.current[activeIndex]
    if (tab) onTabChangeRef.current?.(tab.value)
  }, [activeIndex])

  const renderTabBar = () => (
    // Déborde d'1 pt sur l'en-tête : couvre la rangée de pixels qu'un en-tête de hauteur fractionnaire laisse transparente.
    <View
      onLayout={(event) => setTabBarHeight(event.nativeEvent.layout.height)}
      style={{
        backgroundColor: colors.bg,
        marginTop: -1,
        paddingHorizontal: tokens.space[5],
        paddingTop: tokens.space[3] + 1,
        paddingBottom: tokens.space[3],
      }}
    >
      <JoutioTabs
        scrollable
        label={tabsLabel}
        options={tabs}
        value={(tabs[index]?.value ?? tabs[0]?.value ?? '') as T}
        position={position}
        onChange={(value) => {
          const next = tabs.findIndex((tab) => tab.value === value)
          if (next < 0) return
          if (next === index) inner.current?.scrollToTop()
          else select(next)
        }}
      />
      <HeaderSeparator progress={bottomSeparator} />
    </View>
  )

  const resolvedFloating = ready ? (typeof floating === 'function' ? floating(activeTab?.value) : floating) : undefined
  const resolvedBottomBar = ready ? (typeof bottomBar === 'function' ? bottomBar(activeTab?.value) : bottomBar) : undefined

  return (
    <TabRefreshContext.Provider value={registry}>
      <ActiveTabContext.Provider value={ready ? activeTab?.value : undefined}>
        <TopBannerFrame style={{ backgroundColor: colors.bg }}>
          <CollapsibleTabView
            ref={inner}
            navigationState={{ index, routes }}
            onIndexChange={settle}
            renderScene={({ route }) => {
              const tabIndex = tabs.findIndex((tab) => tab.value === route.key)
              return (
                <TabScene active={tabIndex >= 0 && tabIndex === activeIndex} mounted={ready && mounted.has(route.key)} fallback={<TabSkeleton />}>
                  {tabIndex >= 0 ? (tabs[tabIndex]?.content ?? null) : null}
                </TabScene>
              )
            }}
            renderHeader={() => (
              <Hero
                {...hero}
                heroHeight={heroHeight}
                title={title}
                scroll={scroll}
                pull={refresh.pull}
                titleStart={titleStart}
                titleLength={titleLength}
                barHeight={barHeight}
              />
            )}
            renderTabBar={renderTabBar}
            // Le bas de l'en-tête reste sous la barre compacte, qui le recouvre : les onglets se collent sous elle.
            headerMinHeight={barHeight}
            onScrollOffsetChange={onScrollOffsetChange}
            onPageScroll={onPageScroll}
            {...refresh.tabProps}
            // Sous la barre compacte, au-dessus de l'image qui zoome.
            refreshIndicatorOffset={barHeight + tokens.space[5]}
            lazy
          />

          {/* « Haut de page » sous les onglets collés, comme sur l'Accueil : toute page longue (Mur, Parties…) en profite. */}
          <ScrollToTopPill scroll={scroll} top={barHeight + tabBarHeight + tokens.space[2]} onPress={() => inner.current?.scrollToTop({ animated: true })} />

          {/* Lisibilité de la barre d'état : épinglé à l'écran (pas dans l'en-tête), il reste en place au tiré et s'efface
          quand la barre compacte devient opaque. */}
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                left: 0,
                right: 0,
                top: 0,
                height: 112,
                experimental_backgroundImage: `linear-gradient(to bottom, ${alpha(colors.bg, 0.8)}, transparent)`,
              },
              statusScrim,
            ]}
          />

          {/* Barre compacte, hors de l'en-tête : fixe en haut de l'écran, elle s'opacifie quand le titre passe dessous. */}
          <ParallaxProgressProvider progress={progress}>
            <View
              collapsable={false}
              pointerEvents="box-none"
              style={{ position: 'absolute', left: 0, right: 0, top: 0, height: barHeight, zIndex: 30, elevation: 1, shadowColor: 'transparent' }}
            >
              <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }, opaque]} />
              <HeaderSeparator progress={topSeparator} />
              <CompactBarRow
                title={title}
                premium={hero.premium}
                back={back}
                onBack={onBack}
                right={rightContent}
                titleStart={barTitleStart}
                titleStyle={opaque}
              />
            </View>
          </ParallaxProgressProvider>

          {resolvedFloating && (
            <View style={{ position: 'absolute', right: tokens.space[5], bottom: tokens.space[5] + bottomInset + (resolvedBottomBar ? bottomBarHeight : 0) }}>
              {resolvedFloating}
            </View>
          )}
          {resolvedBottomBar && (
            <View
              onLayout={(event) => setBottomBarHeight(event.nativeEvent.layout.height)}
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                paddingBottom: bottomInset,
                borderTopWidth: HAIRLINE,
                borderTopColor: colors.border,
              }}
            >
              <BottomBarBackground />
              {resolvedBottomBar}
            </View>
          )}
        </TopBannerFrame>
      </ActiveTabContext.Provider>
    </TabRefreshContext.Provider>
  )
}
