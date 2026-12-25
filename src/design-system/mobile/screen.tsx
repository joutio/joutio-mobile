import { ScrollEdgeContext } from './scroll-edge'
import { BottomBarBackground } from './glass'
import { TopBannerAnchor, TopBannerFrame, useScreenTopInset } from './top-banner'
import { scrollEdgeProgress } from './header-geometry'
import { useBottomInset, withBottomInset } from './tab-bar-inset'
import { FloatingSlot } from './floating-slot'
import { useCallback, useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import { FieldRevealContext } from './field-reveal'
import { FIELD_TOOLBAR_HEIGHT, FieldToolbar } from './field-toolbar'
import { KEYBOARD_GAP, KeyboardGapContext } from './keyboard-gap'
import {
  Keyboard,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  type ScrollViewProps,
  type ViewInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller'
import { StickyHeaderContext } from './sticky-header'
import { useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { HeaderSeparator } from './header-separator'
import { useTheme } from '../theme/theme-provider'
import { FLOATING_CLEARANCE } from '../primitives/floating-button'
import { DragToLoadMore, LoadMoreScrollView } from './drag-to-load-more'
import { PullToRefresh, type PullScrollProps } from './pull-to-refresh'

/** Liste paginée de l'écran : la suite se charge en tirant en bas (`DragToLoadMore`, `contenu.md`). */
export interface LoadMoreOptions {
  /** Une page suivante existe (et la précédente n'a pas échoué). */
  enabled: boolean
  loading?: boolean
  resetKey?: unknown
  onLoadMore: () => unknown
}

export interface ScreenProps {
  header?: ReactNode
  /** Barre fixe au-dessus de la bottom nav : action, ligne du joueur, etc. */
  bottomBar?: ReactNode
  /** La barre basse monte au-dessus du clavier (écrans de formulaire), et le champ actif reste au-dessus d'elle. */
  stickyBottomBar?: boolean
  /** Barre ‹ › OK au-dessus du clavier (formulaire à plusieurs champs) ; la barre d’envoi se pose dessus. */
  fieldToolbar?: boolean
  /** `FloatingButton` : en bas à droite du contenu, au-dessus de la barre basse, de la barre d'onglets ou de la zone sûre. */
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
  // Hauteur des actions d'une barre qui suit le clavier, sans sa zone sûre.
  const [stickyHeight, setStickyHeight] = useState(0)
  const toolbarHeight = fieldToolbar ? FIELD_TOOLBAR_HEIGHT : 0
  const keyboardGap = KEYBOARD_GAP + stickyHeight + toolbarHeight
  const stickyTabs = useSharedValue(0)
  const ownOffset = useSharedValue(0)
  const headerOffset = scrollOffset ?? ownOffset
  const headerContext = useMemo(() => ({ docking: stickyTabs, offset: headerOffset }), [stickyTabs, headerOffset])
  const separator = useDerivedValue(() => scrollEdgeProgress(headerOffset.value) * (1 - stickyTabs.value))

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
      if (typeof scrollRef === 'function') scrollRef(node)
      else if (scrollRef) (scrollRef as { current: ScrollViewInstance | null }).current = node
    },
    [scrollRef],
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
  const list = (pull: PullScrollProps) => (
    <Scroller
      // Le ref de keyboard-controller étend celui d'un ScrollView (scrollTo, scrollToEnd…).
      ref={setScrollRef as Ref<never>}
      {...keyboardProps}
      showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never"
      alwaysBounceVertical={pull.alwaysBounceVertical}
      overScrollMode={pull.overScrollMode}
      {...scrollProps}
      scrollEventThrottle={scrollProps?.scrollEventThrottle ?? 16}
      {...scrollHandlers}
      onScroll={(event) => {
        pull.onScroll?.(event)
        scrollHandlers.onScroll(event)
      }}
      onScrollBeginDrag={(event) => {
        pull.onScrollBeginDrag?.()
        scrollProps?.onScrollBeginDrag?.(event)
      }}
      onScrollEndDrag={(event) => {
        pull.onScrollEndDrag?.(event)
        scrollProps?.onScrollEndDrag?.(event)
      }}
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={withBottomInset([{ paddingBottom: 0 }, contentStyle], floating ? bottom + FLOATING_CLEARANCE : bottom)}
    >
      {children}
    </Scroller>
  )
  const revealable = (pull: PullScrollProps) => <FieldRevealContext.Provider value={revealField}>{list(pull)}</FieldRevealContext.Provider>
  const scroller = (
    <PullToRefresh onRefresh={onRefresh}>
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
    <TopBannerAnchor style={{ paddingBottom: safeBottom }} onLayout={stickyBottomBar ? (event) => setStickyHeight(event.nativeEvent.layout.height - safeBottom) : undefined}>
      <BottomBarBackground />
      {bottomBar}
      {/* Filet haut permanent (2026-11-19), défilement ou non. Après la barre : son fond ne couvre pas le filet. */}
      <HeaderSeparator edge="top" />
    </TopBannerAnchor>
  )
  const extras = (
    <>
      {/* Clavier ouvert, la zone sûre de la barre passe derrière lui. */}
      {bar && stickyBottomBar ? <KeyboardStickyView offset={{ opened: safeBottom - toolbarHeight }}>{bar}</KeyboardStickyView> : bar}
      {fieldToolbar && <FieldToolbar />}
      {overlay}
    </>
  )

  return (
    <TopBannerFrame style={{ backgroundColor: colors.bg }}>
      <KeyboardGapContext.Provider value={keyboardGap}>
      <StickyHeaderContext.Provider value={headerContext}>
        <ScrollEdgeContext.Provider value={headerOffset}>
          <View collapsable={false} style={{ paddingTop: screenTop, zIndex: 30, elevation: 1, shadowColor: 'transparent' }}>
            {header}
            {header && <HeaderSeparator progress={separator} />}
          </View>
          {scroll ? (
            scroller
          ) : (
            <View style={[{ flex: 1, paddingBottom: bottom }, contentStyle]}>{children}</View>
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
