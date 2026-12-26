import { ScrollEdgeContext } from './scroll-edge'
import { BottomBarBackground } from './glass'
import { TopBannerFrame, useScreenTopInset } from './top-banner'
import { scrollEdgeProgress } from './header-geometry'
import { useBottomInset, withBottomInset } from './tab-bar-inset'
import { FloatingSlot, ReservedBottomContext, useFloatingInset } from './floating-slot'
import { useCallback, useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import { FieldRevealContext } from './field-reveal'
import { FIELD_TOOLBAR_HEIGHT, FieldToolbar } from './field-toolbar'
import { KEYBOARD_GAP, KeyboardGapContext } from './keyboard-gap'
import {
  Keyboard,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  type ScrollViewProps,
  type ViewInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { KeyboardAwareScrollView, KeyboardStickyView, useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller'
import { StickyHeaderContext } from './sticky-header'
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { HeaderSeparator } from './header-separator'
import { useTheme } from '../theme/theme-provider'
import { FLOATING_CLEARANCE } from '../primitives/floating-button'
import { DragToLoadMore, LoadMoreScrollView } from './drag-to-load-more'
import { LargeTitleContext, LargeTitleSpacer, MorphingHeader, useLargeTitleHeight, useLargeTitleScroll } from './morphing-header'
import { PullToRefresh, type PullScrollProps } from './pull-to-refresh'
import { useSearchLift } from './search-lift'
import { useTitleRoom } from './title-room'

const paddingEnd = (style: StyleProp<ViewStyle>) => {
  const flat = StyleSheet.flatten(style) ?? {}
  return Number(flat.paddingBottom ?? flat.paddingVertical ?? flat.padding ?? 0)
}

/** Liste paginée de l'écran : la suite se charge en tirant en bas (`DragToLoadMore`, `contenu.md`). */
export interface LoadMoreOptions {
  /** Une page suivante existe (et la précédente n'a pas échoué). */
  enabled: boolean
  loading?: boolean
  resetKey?: unknown
  onLoadMore: () => unknown
}

/** Grand titre qui se replie dans la barre (`MorphingHeader`). `header` se pose dessous, fixe. */
export interface LargeTitleOptions {
  title: string
  subtitle?: string
  /** Après le titre (badge Premium). */
  badge?: ReactNode
  /** Nom de la page précédente : pose le chevron de retour. */
  back?: string
  onBack?: () => void
  /** Logo dans la barre au repos (Accueil). */
  brand?: ReactNode
  /** Page sans défilement qui puisse replier le titre : il reste dans la barre. */
  compact?: boolean
  leftAction?: ReactNode
  rightAction?: ReactNode
  /**
   * Défilement qui pilote le titre quand l'écran ne le porte pas (onglets, liste externe) : le contenu réserve alors
   * lui-même `LargeTitleSpacer`. Absent, celui de l'écran.
   */
  scrollY?: SharedValue<number>
  /** Collé sous la barre, monte avec le titre (champ de recherche). La suite se dessine dessous. */
  accessory?: ReactNode
  /** Recherche en cours : avec `accessory`, la barre est poussée hors de l'écran et l'accessoire prend sa place. */
  searching?: boolean
}

export interface ScreenProps {
  header?: ReactNode
  largeTitle?: LargeTitleOptions
  /** Barre fixe au-dessus de la bottom nav : action, ligne du joueur, etc. */
  bottomBar?: ReactNode
  /** La barre basse monte au-dessus du clavier (écrans de formulaire), et le champ actif reste au-dessus d'elle. */
  stickyBottomBar?: boolean
  /** Barre ‹ › OK au-dessus du clavier (formulaire à plusieurs champs) ; la barre d’envoi se pose dessus. */
  fieldToolbar?: boolean
  /** `FloatingButton` : en bas à droite du contenu, à la hauteur qu'il a au-dessus de la barre d'onglets. */
  floating?: ReactNode
  /** Feuilles, dialogs et toasts. */
  overlay?: ReactNode
  /**
   * `true` (défaut) : le contenu défile dans un ScrollView. `false` : l'écran fournit sa liste
   * (FlatList, SectionList) qui remplit la place.
   */
  scroll?: boolean
  scrollProps?: Omit<ScrollViewProps, 'children'>
  scrollRef?: Ref<ScrollViewInstance>
  /** Position du défilement fourni par une liste externe (`scroll=false`). */
  scrollOffset?: SharedValue<number>
  /** Tirer pour rafraîchir : l'indicateur reste affiché jusqu'à la fin de la promesse. */
  onRefresh?: () => Promise<unknown> | void
  /** Pagination au geste sur le défilement de l'écran. */
  loadMore?: LoadMoreOptions
  contentStyle?: StyleProp<ViewStyle>
  children: ReactNode
}

/**
 * Structure d'un écran : header fixe sous la safe area haute, contenu qui défile (seule zone mobile),
 * barre basse facultative, safe area basse si l'écran n'est pas dans les onglets.
 */
export function Screen({
  header,
  largeTitle,
  bottomBar,
  stickyBottomBar = false,
  fieldToolbar = false,
  floating,
  overlay,
  scroll = true,
  scrollProps,
  scrollRef,
  scrollOffset,
  loadMore,
  onRefresh,
  contentStyle,
  children,
}: ScreenProps) {
  const { colors } = useTheme()
  const screenTop = useScreenTopInset()
  const safeBottom = useBottomInset()
  const bottom = bottomBar ? 0 : safeBottom
  const floatingBottom = useFloatingInset(bottom)
  // Hauteur des actions d'une barre qui suit le clavier, sans sa zone sûre.
  const [stickyHeight, setStickyHeight] = useState(0)
  const toolbarHeight = fieldToolbar ? FIELD_TOOLBAR_HEIGHT : 0
  const keyboardGap = KEYBOARD_GAP + stickyHeight + toolbarHeight
  const stickyTabs = useSharedValue(0)
  const ownOffset = useSharedValue(0)
  const headerOffset = scrollOffset ?? ownOffset
  const headerContext = useMemo(() => ({ docking: stickyTabs, offset: headerOffset }), [stickyTabs, headerOffset])
  const separator = useDerivedValue(() => scrollEdgeProgress(headerOffset.value) * (1 - stickyTabs.value))

  const titleHeight = useLargeTitleHeight(Boolean(largeTitle?.subtitle))
  const titleScroll = useLargeTitleScroll()
  const hasTitle = largeTitle !== undefined
  const titleOffset = largeTitle?.scrollY ?? titleScroll.scrollY
  // Clavier ouvert sur un écran qui saisit : le titre reste replié, les champs gardent la place.
  const keyboard = useReanimatedKeyboardAnimation()
  // Un champ de recherche n'est pas un formulaire : c'est lui qui pousse la barre (`useSearchLift`).
  const followsKeyboard = (scroll || stickyBottomBar) && largeTitle?.accessory === undefined
  const compact = largeTitle?.compact === true
  const collapsed = useDerivedValue(() => (compact ? 1 : followsKeyboard ? keyboard.progress.value : 0), [compact, followsKeyboard])
  const titleState = useMemo(
    () => (hasTitle ? { scrollY: titleOffset, height: titleHeight, collapsed } : null),
    [hasTitle, titleOffset, titleHeight, collapsed],
  )
  // Tiré pour rafraîchir ou onglets : le titre reste en place (la pastille passe dessous), sinon il suit le rebond.
  const titleFollowsPull = scroll && largeTitle?.scrollY === undefined && onRefresh === undefined
  const hasAccessory = largeTitle?.accessory !== undefined
  const searching = hasAccessory && largeTitle?.searching === true
  const lift = useSearchLift(searching, titleOffset, titleHeight)
  const overlap = hasAccessory ? titleHeight : 0
  const accessoryStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -Math.max(0, Math.min(overlap, titleOffset.value)) }] }), [overlap])
  const accessoryEdge = useDerivedValue(() => scrollEdgeProgress(titleOffset.value - overlap), [overlap])

  // Champ touché toujours visible au-dessus du clavier (2026-11-07) : le défilement d'un écran suit le clavier
  // (keyboard-controller). Une liste paginée garde son défilement (`LoadMoreScrollView`) : ses champs sont en tête.
  const Scroller = loadMore ? LoadMoreScrollView : KeyboardAwareScrollView
  const keyboardProps = Scroller === KeyboardAwareScrollView ? { bottomOffset: keyboardGap, keyboardShouldPersistTaps: 'handled' as const } : {}
  // Position du défilement publiée au chrome de l'écran (séparateur d'en-tête).
  const scrollHandlers = {
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      headerOffset.value = event.nativeEvent.contentOffset.y + event.nativeEvent.contentInset.top
      scrollProps?.onScroll?.(event)
    },
    onContentSizeChange: scrollProps?.onContentSizeChange,
    onLayout: scrollProps?.onLayout,
    onScrollBeginDrag: scrollProps?.onScrollBeginDrag,
    onScrollEndDrag: scrollProps?.onScrollEndDrag,
    onMomentumScrollEnd: scrollProps?.onMomentumScrollEnd,
  }
  // Champ touché entier au-dessus du clavier (`field-reveal.ts`) : la bibliothèque ne cale que le curseur.
  const ownScroll = useRef<ScrollViewInstance | null>(null)
  const setScrollRef = useCallback(
    (node: ScrollViewInstance | null) => {
      ownScroll.current = node
      if (node && hasTitle) titleScroll.ref(node as never)
      if (typeof scrollRef === 'function') scrollRef(node)
      else if (scrollRef) (scrollRef as { current: ScrollViewInstance | null }).current = node
    },
    [scrollRef, titleScroll, hasTitle],
  )
  const revealField = useCallback(
    (node: ViewInstance) => {
      const keyboard = Keyboard.metrics()
      if (!keyboard) return
      node.measureInWindow((_x, y, _width, height) => {
        const overflow = y + height - (keyboard.screenY - keyboardGap)
        if (overflow > 0) ownScroll.current?.scrollTo({ y: headerOffset.value + overflow, animated: true })
      })
    },
    [headerOffset, keyboardGap],
  )
  const titleRoom = useTitleRoom(largeTitle !== undefined && largeTitle.scrollY === undefined && !compact ? titleHeight : 0)
  const padded = withBottomInset([{ paddingBottom: 0 }, contentStyle], floating ? floatingBottom + FLOATING_CLEARANCE : bottom)
  const list = (pull: PullScrollProps) => (
    <Scroller
      // Le ref de keyboard-controller étend celui d'un ScrollView (scrollTo, scrollToEnd…).
      ref={setScrollRef as Ref<never>}
      {...keyboardProps}
      showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never"
      {...pull}
      {...scrollProps}
      scrollEventThrottle={scrollProps?.scrollEventThrottle ?? 16}
      {...scrollHandlers}
      onLayout={(event) => {
        titleRoom.onLayout(event)
        scrollProps?.onLayout?.(event)
      }}
      onContentSizeChange={(width, height) => {
        titleRoom.onContentSizeChange(width, height)
        scrollProps?.onContentSizeChange?.(width, height)
      }}
      // Sans tiré pour rafraîchir, un contenu qui tient ne bouge pas (rebond d'iOS compris).
      alwaysBounceVertical={onRefresh !== undefined || !hasTitle}
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={titleRoom.extra ? [padded, { paddingBottom: paddingEnd(padded) + titleRoom.extra }] : padded}
    >
      {largeTitle && largeTitle.scrollY === undefined && (
        <LargeTitleContext.Provider value={titleState}>
          <LargeTitleSpacer />
        </LargeTitleContext.Provider>
      )}
      {children}
    </Scroller>
  )
  const revealable = (pull: PullScrollProps) => <FieldRevealContext.Provider value={revealField}>{list(pull)}</FieldRevealContext.Provider>
  const scroller = (
    <PullToRefresh onRefresh={onRefresh} top={hasTitle ? titleHeight : 0}>
      {(pull) =>
        loadMore ? (
          <DragToLoadMore resetKey={loadMore.resetKey} enabled={loadMore.enabled} loading={loadMore.loading} onLoadMore={loadMore.onLoadMore}>
            {revealable(pull)}
          </DragToLoadMore>
        ) : (
          revealable(pull)
        )
      }
    </PullToRefresh>
  )
  const bar = bottomBar && (
    <View
      style={{ paddingBottom: safeBottom }}
      onLayout={stickyBottomBar ? (event) => setStickyHeight(event.nativeEvent.layout.height - safeBottom) : undefined}
    >
      <BottomBarBackground />
      {bottomBar}
      {/* Filet haut permanent (2026-11-19), défilement ou non. Après la barre : son fond ne couvre pas le filet. */}
      <HeaderSeparator edge="top" />
    </View>
  )
  const extras = (
    <>
      {/* Clavier ouvert, la zone sûre de la barre passe derrière lui. */}
      {bar && stickyBottomBar ? <KeyboardStickyView offset={{ opened: safeBottom - toolbarHeight }}>{bar}</KeyboardStickyView> : bar}
      {fieldToolbar && <FieldToolbar />}
      {overlay}
    </>
  )

  const content = scroll ? (
    scroller
  ) : (
    <View style={[{ flex: 1, paddingBottom: bottom }, contentStyle]}>
      <ReservedBottomContext.Provider value={bottom}>
        <LargeTitleContext.Provider value={titleState}>{children}</LargeTitleContext.Provider>
      </ReservedBottomContext.Provider>
    </View>
  )
  const chrome = largeTitle ? (
    // Sans fond ni toucher propres : sous un accessoire, la liste occupe la place du grand titre.
    <Animated.View
      pointerEvents="box-none"
      collapsable={false}
      style={[{ zIndex: 30, elevation: 1, shadowColor: 'transparent' }, hasAccessory && lift.barStyle]}
    >
      <View pointerEvents="box-none" accessibilityElementsHidden={searching} importantForAccessibility={searching ? 'no-hide-descendants' : 'auto'}>
        <MorphingHeader
          title={largeTitle.title}
          subtitle={largeTitle.subtitle}
          badge={largeTitle.badge}
          back={largeTitle.back}
          onBack={largeTitle.onBack}
          brand={largeTitle.brand}
          collapsed={collapsed}
          leftAction={largeTitle.leftAction}
          rightAction={largeTitle.rightAction}
          scrollY={titleOffset}
          followsPull={titleFollowsPull}
          separator={!hasAccessory}
        />
      </View>
      {/* Contrôle fixe sous la barre (versions d'un signalement). */}
      {header}
      {hasAccessory && <View pointerEvents="none" style={{ height: overlap }} />}
      {hasAccessory && (
        <Animated.View style={[{ backgroundColor: colors.bg }, accessoryStyle]}>
          {largeTitle.accessory}
          <HeaderSeparator progress={accessoryEdge} />
        </Animated.View>
      )}
    </Animated.View>
  ) : (
    <View collapsable={false} style={{ paddingTop: screenTop, zIndex: 30, elevation: 1, shadowColor: 'transparent' }}>
      {header}
      {header && <HeaderSeparator progress={separator} />}
    </View>
  )

  return (
    <TopBannerFrame style={{ backgroundColor: colors.bg }}>
      <KeyboardGapContext.Provider value={keyboardGap}>
        <StickyHeaderContext.Provider value={headerContext}>
          <ScrollEdgeContext.Provider value={headerOffset}>
            {hasAccessory ? (
              // Découpé sous la bande du haut : le bloc qui monte ne passe jamais dessus.
              <View style={{ flex: 1, overflow: 'hidden' }}>
                {chrome}
                <Animated.View style={[{ flex: 1, marginTop: -overlap, marginBottom: -lift.overflow }, lift.contentStyle]}>{content}</Animated.View>
                {/* La barre d'état reste opaque au-dessus de ce qui monte. */}
                <View
                  pointerEvents="none"
                  style={{ position: 'absolute', left: 0, right: 0, top: 0, height: screenTop, backgroundColor: colors.bg, zIndex: 40, elevation: 2, shadowColor: 'transparent' }}
                />
              </View>
            ) : (
              <>
                {chrome}
                {content}
              </>
            )}
            <View style={{ height: 0, zIndex: 10 }}>
              <FloatingSlot bottom={bottom}>{floating}</FloatingSlot>
            </View>
            {extras}
          </ScrollEdgeContext.Provider>
        </StickyHeaderContext.Provider>
      </KeyboardGapContext.Provider>
    </TopBannerFrame>
  )
}
