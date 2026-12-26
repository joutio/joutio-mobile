import { Image } from 'expo-image'
import { BottomBarBackground } from './glass'
import { TopBannerAnchor, TopBannerFrame, useScreenTopInset } from './top-banner'
import { memo, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react'
import { Platform, SectionList, StyleSheet, View } from 'react-native'
import {
  CollapsibleTabView,
  createTabList,
  TabFlatList,
  TabScrollView as NativeTabScrollView,
  type CollapsibleTabsRef,
  type Route,
} from 'react-native-collapsible-tabs-native'
import Animated, { useAnimatedReaction, useAnimatedStyle, useDerivedValue, useEvent, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useReducedMotion } from '../motion'
import { Segmented } from '../primitives/segmented'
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
import { useBottomInset } from './tab-bar-inset'
import { dockHaptic } from './dock-haptic'
import { FloatingSlot } from './floating-slot'
import { PullIndicator, useRefreshHold } from './pull-to-refresh'
import { useTransitionDone } from './use-transition-done'
import { ScrollToTopPill } from './scroll-to-top-pill'
import { Skeleton } from '../primitives/skeleton'
import { PullDragContext, TabPageActiveContext, withActivePageScrollsToTop } from './tab-page'
import { CompactBarRow, compactBarProgress, HERO_HEIGHT, heroImageTransform, heroTitleOpacity, ParallaxProgressProvider, useTitleHandoff, HeroEyebrow, type TitleHandoff } from './parallax-screen'
import { heroHold, heroPull } from './hero-transform'

export type { CollapsibleTabsRef }

/**
 * Listes d'un onglet : à utiliser **directement** comme contenu de `tabs[].content`. Chacune est virtualisée et
 * décalée sous l'en-tête (`react-native-collapsible-tabs-native`, qui replie l'en-tête en natif).
 */
export const TabList = withActivePageScrollsToTop(TabFlatList) as typeof TabFlatList
export const TabSectionList = withActivePageScrollsToTop(createTabList(SectionList)) as typeof SectionList
export const TabScrollView = withActivePageScrollsToTop(NativeTabScrollView)

/** Page en attente (transition d'entrée) : squelettes génériques, décalés sous l'en-tête comme une vraie page. */
export function TabSkeleton() {
  return (
    <TabScrollView scrollEnabled={false} contentContainerStyle={{ gap: tokens.space[4], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2] }}>
      <Skeleton shape="row" />
      <Skeleton shape="card" />
      <Skeleton shape="card" />
    </TabScrollView>
  )
}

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
  /**
   * Barre fixe en bas de l'écran, au-dessus de la barre d'onglets (ligne du joueur dans un classement). En fonction,
   * reçoit l'onglet affiché : l'écran n'a pas à tenir cet état, et changer d'onglet ne le rend pas de nouveau.
   */
  bottomBar?: ReactNode | ((tab: T) => ReactNode)
  /** Sous l'image : défile avec elle (statistiques, actions principales). */
  intro?: ReactNode
  tabs: readonly CollapsibleTab<T>[]
  /** Nom accessible de la barre d'onglets. */
  tabsLabel: string
  initialTab?: T
  onTabChange?: (value: T) => void
  /** Bouton flottant, en bas à droite. En fonction, reçoit l'onglet affiché (comme `bottomBar`). */
  floating?: ReactNode | ((tab: T) => ReactNode)
  tabsRef?: Ref<CollapsibleTabsRef>
  /** Tiré vers le bas : recharge toute la page (en-tête et onglets). Le spinner reste jusqu'à la fin de la promesse. */
  onRefresh?: () => Promise<unknown> | void
}

/** Fondu de l'image vers le fond, en bas de la bannière. */
const fadeOf = (bg: string) => `linear-gradient(to top, ${bg}, ${alpha(bg, 0.4)}, transparent)`

const INTRO_PADDING_TOP = tokens.space[2]
/** Bord adouci par iOS sous la place retenue : le haut de l'écran recouvert pendant la lecture couvre les deux. */
const EDGE_SOFTNESS = 34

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
  /** Tiré d'Android, qui ne déplace pas le contenu (iOS le rend en défilement négatif). */
  /** Place retenue par le contenu pendant la lecture. */
  hold: SharedValue<number>
  /** Passage du titre sous la barre compacte, mesuré. */
  handoff: TitleHandoff
}

/**
 * Image en parallaxe et titre qui s'efface : l'en-tête que le natif replie. Mémorisé : changer d'onglet ne le rend pas
 * de nouveau.
 */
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
  hold,
  handoff,
}: HeroProps) {
  const { start: titleStart, length: titleLength, onBlockLayout, onTitleLayout } = handoff
  const { colors } = useTheme()
  const reduced = useReducedMotion()
  const imageStyle = useAnimatedStyle(() => ({ transform: heroImageTransform(scroll.value - hold.value, reduced, heroHeight) }))
  const titleStyle = useAnimatedStyle(() => ({ opacity: heroTitleOpacity(scroll.value, titleStart.value, titleLength.value) }))

  return (
    <View style={{ backgroundColor: colors.bg }}>
      {/* Découpe qui déborde vers le haut (comme ParallaxScreen) : au tiré, le natif descend l'en-tête et l'image
          zoomée couvre l'espace libéré au-dessus, au lieu d'être coupée au bord de la bannière. */}
      <View style={{ marginTop: -heroHeight * 4, paddingTop: heroHeight * 4, overflow: 'hidden' }}>
        <View style={{ height: heroHeight, backgroundColor: colors.surface }} accessible accessibilityRole="header" accessibilityLabel={title}>
          {/* Sans image, le fond uni continue au-dessus : descendu, il ne laisse pas de bande à la couleur de la page. */}
          {image === undefined && (
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: '100%', height: heroHeight, backgroundColor: colors.surface }} />
          )}
          {image !== undefined && (
            <Animated.View style={[StyleSheet.absoluteFill, imageStyle]}>
              <Image source={image} contentFit="cover" style={StyleSheet.absoluteFill} />
            </Animated.View>
          )}
          <View style={[StyleSheet.absoluteFill, { experimental_backgroundImage: fadeOf(colors.bg) }]} />
          <Animated.View
            onLayout={onBlockLayout}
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
            {eyebrow && (
              <HeroEyebrow scroll={scroll} handoff={handoff}>
                {eyebrow}
              </HeroEyebrow>
            )}
            <View onLayout={onTitleLayout} style={{ alignSelf: 'stretch', alignItems: centered ? 'center' : 'flex-start' }}>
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
            </View>
          </Animated.View>
        </View>
      </View>
      {intro && <View style={{ paddingHorizontal: tokens.space[5], paddingTop: INTRO_PADDING_TOP, paddingBottom: tokens.space[4] }}>{intro}</View>}
    </View>
  )
})

/**
 * Page d'onglet mémorisée : un changement d'onglet ne rend que les pages entrante et sortante (`active` change), les
 * autres gardent leur rendu. L'activité se lit par `useTabPageActive`, jamais par un état de l'écran parent.
 */
const TabScene = memo(function TabScene({ content, active, ready }: { content: ReactNode; active: boolean; ready: boolean }) {
  return <TabPageActiveContext.Provider value={active}>{ready ? content : <TabSkeleton />}</TabPageActiveContext.Provider>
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
  // Dans un onglet, la barre d'onglets porte déjà la zone sûre du bas.
  const bottomInset = useBottomInset()
  // Sous la bande du haut, la barre compacte n'a plus de safe area à couvrir.
  const barHeight = useScreenTopInset() + TOP_BAR_HEIGHT
  const refresh = usePageRefresh(onRefresh)
  const headerGeometry = refresh.header
  // L'écran s'ouvre tout de suite : en-tête et onglets d'abord, contenu des pages après l'animation d'entrée. Une racine
  // d'onglet (`back={false}`) n'a pas d'animation d'entrée : son contenu se monte sans attendre.
  const ready = useTransitionDone(back)
  const [tabBarHeight, setTabBarHeight] = useState(0)

  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      tabs.findIndex((tab) => tab.value === initialTab),
    ),
  )
  const routes: Route[] = tabs.map((tab) => ({ key: tab.value, title: tab.label }))
  const inner = useRef<CollapsibleTabsRef>(null)
  useImperativeHandle(tabsRef, () => ({
    scrollToTop: (options) => inner.current?.scrollToTop(options),
    setIndex: (value, options) => inner.current?.setIndex(value, options),
    collapse: (options) => inner.current?.collapse(options),
    expand: (options) => inner.current?.expand(options),
  }))

  // Défilement de la liste active et position du pager, lus depuis le callback natif, sur le thread UI.
  const scroll = useSharedValue(0)
  const held = useRefreshHold(refresh.refreshing, scroll, heroHold(heroHeight))
  const bounces = Platform.OS === 'ios'
  // La valeur seule : capturer `refresh` entier entraînerait son gestionnaire d'événements dans le worklet.
  const { pull } = refresh
  // iOS : le natif freine le rebond et retient le contenu (`heroHold`), `scroll` est déjà la position visible. Android :
  // la place s'ouvre ici, sous le doigt puis pendant la lecture.
  const none = useSharedValue(0)
  const pulled = useDerivedValue(() => Math.max(held.hold.value, heroPull(pull.value, heroHeight)))
  const hold = bounces ? none : pulled
  const lowered = useAnimatedStyle(() => ({ transform: [{ translateY: hold.value }] }))
  const shown = useDerivedValue(() => scroll.value - hold.value)
  // Le conteneur natif découpe à son bord : la bande qu'il libère en descendant est couverte par la même image, placée
  // et zoomée comme celle de l'en-tête.
  const reduced = useReducedMotion()
  const heroFade = fadeOf(colors.bg)
  const cover = useAnimatedStyle(() => ({ opacity: hold.value > 0 ? 1 : 0 }))
  const coverOffset = useAnimatedStyle(() => ({ transform: [{ translateY: hold.value - scroll.value }] }))
  const coverImage = useAnimatedStyle(() => ({ transform: heroImageTransform(scroll.value - hold.value, reduced, heroHeight) }))
  const position = useSharedValue(index)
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
  const handoff = useTitleHandoff(heroHeight, barHeight)
  const { start: titleStart, length: titleLength } = handoff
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
  const activeTab = (tabs[index]?.value ?? tabs[0]?.value) as T
  const floatingContent = typeof floating === 'function' ? floating(activeTab) : floating
  const bottomBarContent = typeof bottomBar === 'function' ? bottomBar(activeTab) : bottomBar
  const statusScrim = useAnimatedStyle(() => ({ opacity: 1 - progress.value }))

  const changeIndex = (next: number) => {
    setIndex(next)
    const tab = tabs[next]
    if (tab) onTabChange?.(tab.value)
  }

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
      <Segmented
        tabs
        scrollable
        label={tabsLabel}
        options={tabs}
        value={(tabs[index]?.value ?? tabs[0]?.value ?? '') as T}
        position={position}
        onChange={(value) => {
          const next = tabs.findIndex((tab) => tab.value === value)
          if (next < 0) return
          if (next === index) inner.current?.scrollToTop()
          else changeIndex(next)
        }}
      />
      <HeaderSeparator progress={bottomSeparator} overPages />
    </View>
  )

  return (
    <TopBannerFrame style={{ backgroundColor: colors.bg }}>
      <PullDragContext.Provider value={refresh.dragging}>
        <Animated.View style={[{ flex: 1 }, !bounces && lowered]}>
          <CollapsibleTabView
            ref={inner}
            navigationState={{ index, routes }}
            onIndexChange={changeIndex}
            renderScene={({ route }) => (
              <TabScene active={route.key === routes[index]?.key} ready={ready} content={tabs.find((tab) => tab.value === route.key)?.content ?? null} />
            )}
            renderHeader={() => (
              <Hero
                {...hero}
                heroHeight={heroHeight}
                title={title}
                scroll={scroll}
                hold={hold}
                handoff={handoff}
              />
            )}
            renderTabBar={renderTabBar}
            // Le bas de l'en-tête reste sous la barre compacte, qui le recouvre : les onglets se collent sous elle.
            headerMinHeight={barHeight}
            onScrollOffsetChange={onScrollOffsetChange}
            onPageScroll={onPageScroll}
            {...refresh.tabProps}
            refreshIndicatorOffset={barHeight + tokens.space[5]}
            heroHold={heroHold(heroHeight)}
            onDockSnap={dockHaptic}
            lazy
          />
        </Animated.View>
        {/* Posée par-dessus, débordant un peu sous le bord : iOS adoucit le haut du conteneur natif. */}
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              left: 0,
              right: 0,
              top: 0,
              height: heroHold(heroHeight) + EDGE_SOFTNESS,
              overflow: 'hidden',
              backgroundColor: hero.image === undefined ? colors.surface : undefined,
            },
            cover,
          ]}
        >
          <Animated.View style={[{ height: heroHeight }, coverOffset]}>
            {hero.image !== undefined && (
              <Animated.View style={[StyleSheet.absoluteFill, coverImage]}>
                <Image source={hero.image} contentFit="cover" style={StyleSheet.absoluteFill} />
              </Animated.View>
            )}
            <View style={[StyleSheet.absoluteFill, { experimental_backgroundImage: heroFade }]} />
          </Animated.View>
        </Animated.View>
      </PullDragContext.Provider>

      {onRefresh && <PullIndicator pull={refresh.pull} refreshing={refresh.refreshing} top={barHeight} scroll={shown} />}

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
          <CompactBarRow title={title} premium={hero.premium} back={back} onBack={onBack} right={rightContent} titleStart={barTitleStart} titleStyle={opaque} />
        </View>
      </ParallaxProgressProvider>

      <FloatingSlot bottom={bottomInset + (bottomBarContent ? bottomBarHeight : 0)}>{floatingContent}</FloatingSlot>
      {bottomBarContent && (
        <TopBannerAnchor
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
          {bottomBarContent}
        </TopBannerAnchor>
      )}
    </TopBannerFrame>
  )
}
