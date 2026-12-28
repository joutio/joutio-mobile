import { GlassBackground } from '../atoms/glass'
import { TopBannerFrame, useScreenTopInset } from '../organisms/top-banner'
import { useBottomInset, withBottomInset } from '../lib/tab-bar-inset'
import { FloatingSlot, ReservedBottomContext, useFloatingInset } from '../atoms/floating-slot'
import { useCallback, useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import { FieldRevealContext } from '../lib/field-reveal'
import { FIELD_TOOLBAR_HEIGHT, FieldToolbar } from '../organisms/field-toolbar'
import { KEYBOARD_GAP, KeyboardGapContext } from '../lib/keyboard-gap'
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
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { useTheme } from '../theme/theme-provider'
import { HAIRLINE } from '../theme/hairline'
import { FLOATING_CLEARANCE } from '../atoms/floating-button'
import { tokens } from '../tokens.generated'
import { assignRef } from '../lib/assign-ref'
import { DragToLoadMore, LoadMoreScrollView, type LoadMoreOptions } from '../organisms/drag-to-load-more'
import {
  MorphingHeader,
  LargeTitleContext,
  LargeTitleSpacer,
  useLargeTitleHeight,
  useLargeTitleScroll,
  type LargeTitleState,
} from '../organisms/morphing-header'
import { PullToRefresh, type PullScrollProps } from '../organisms/pull-to-refresh'
import { useSearchLift } from '../lib/search-lift'
import { useTitleRoom } from '../lib/title-room'

const paddingEnd = (style: StyleProp<ViewStyle>) => {
  const flat = StyleSheet.flatten(style) ?? {}
  return Number(flat.paddingBottom ?? flat.paddingVertical ?? flat.padding ?? 0)
}

export interface ScreenProps {
  /** Grand titre qui se replie dans la barre (`MorphingHeader`, `navigation.md` § Barre du haut). */
  title?: string
  /** Contexte de la page sous le titre ; il le suit dans la barre. */
  subtitle?: string
  /** Après le titre, réduit avec lui (badge Premium). */
  badge?: ReactNode
  /** Nom de la page précédente : pose le chevron de retour. */
  back?: string
  onBack?: () => void
  /** Boutons à droite de la barre. */
  actions?: ReactNode
  /** Logo dans la barre au repos (Accueil). */
  brand?: ReactNode
  /** Rien ne défile d'un bloc (pages pleine hauteur) : le titre reste dans la barre, le contenu commence dessous. */
  compact?: boolean
  /** Barre sur mesure d'un parcours plein écran (rejoindre) : remplace la barre et le titre. */
  header?: ReactNode
  /** Reste collé sous la barre, monte avec le titre (champ de recherche, sélecteur de version). */
  sticky?: ReactNode
  /** Recherche en cours : avec `sticky`, la barre est poussée hors de l'écran et le champ prend sa place. */
  searching?: boolean
  /**
   * Défilement qui pilote le titre quand l'écran ne le porte pas (onglets, liste externe) : le contenu réserve alors
   * lui-même `LargeTitleSpacer`. Absent, celui de l'écran.
   */
  scrollY?: SharedValue<number>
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
  /** Tirer pour rafraîchir : l'indicateur reste affiché jusqu'à la fin de la promesse. */
  onRefresh?: () => Promise<unknown> | void
  /** Pagination au geste sur le défilement de l'écran. */
  loadMore?: LoadMoreOptions
  contentStyle?: StyleProp<ViewStyle>
  children: ReactNode
}

/**
 * Structure d'un écran : barre du haut, contenu qui défile (seule zone mobile), barre basse facultative, safe area basse
 * si l'écran n'est pas dans les onglets. La barre et le bloc collé ont le fond de
 * l'écran, opaque : ni voile ni filet sous eux.
 */
export function Screen({
  title,
  subtitle,
  badge,
  back,
  onBack,
  actions,
  brand,
  compact = false,
  header,
  sticky,
  searching = false,
  scrollY,
  bottomBar,
  stickyBottomBar = false,
  fieldToolbar = false,
  floating,
  overlay,
  scroll = true,
  scrollProps,
  scrollRef,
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

  const hasTitle = title !== undefined
  const hasSticky = sticky !== undefined
  const largeTitle = useLargeTitleHeight(Boolean(subtitle))
  const titleHeight = hasTitle ? largeTitle : 0
  const titleScroll = useLargeTitleScroll()
  const titleOffset = scrollY ?? titleScroll.scrollY
  const ownOffset = useSharedValue(0)
  // Clavier ouvert sur un écran qui saisit : le titre reste replié, les champs gardent la place.
  const keyboard = useReanimatedKeyboardAnimation()
  // Un champ de recherche n'est pas un formulaire : c'est lui qui pousse la barre (`useSearchLift`).
  const followsKeyboard = (scroll || stickyBottomBar) && !hasSticky
  const collapsed = useDerivedValue(() => (compact ? 1 : followsKeyboard ? keyboard.progress.value : 0), [compact, followsKeyboard])
  const titleState = useMemo<LargeTitleState | null>(
    () => (hasTitle ? { scrollY: titleOffset, height: titleHeight, collapsed } : null),
    [hasTitle, titleOffset, titleHeight, collapsed],
  )
  // Tiré pour rafraîchir ou onglets : le titre reste en place (la pastille passe dessous), sinon il suit le rebond.
  const titleFollowsPull = scroll && scrollY === undefined && onRefresh === undefined
  const searchActive = hasSticky && searching
  const lift = useSearchLift(searchActive, titleOffset, titleHeight)
  const overlap = hasSticky && !compact ? titleHeight : 0
  const accessoryStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -Math.max(0, Math.min(overlap, titleOffset.value)) }] }), [overlap])
  // Champ touché toujours visible au-dessus du clavier (2026-11-07) : le défilement d'un écran suit le clavier
  // (keyboard-controller). Une liste paginée garde son défilement (`LoadMoreScrollView`) : ses champs sont en tête.
  const Scroller = loadMore ? LoadMoreScrollView : KeyboardAwareScrollView
  const keyboardProps = Scroller === KeyboardAwareScrollView ? { bottomOffset: keyboardGap, keyboardShouldPersistTaps: 'handled' as const } : {}
  const scrollHandlers = {
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      ownOffset.value = event.nativeEvent.contentOffset.y + event.nativeEvent.contentInset.top
      scrollProps?.onScroll?.(event)
    },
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
      assignRef(scrollRef, node)
    },
    [scrollRef, titleScroll, hasTitle],
  )
  const revealField = useCallback(
    (node: ViewInstance) => {
      const keyboard = Keyboard.metrics()
      if (!keyboard) return
      node.measureInWindow((_x, y, _width, height) => {
        const overflow = y + height - (keyboard.screenY - keyboardGap)
        if (overflow > 0) ownScroll.current?.scrollTo({ y: ownOffset.value + overflow, animated: true })
      })
    },
    [ownOffset, keyboardGap],
  )
  const titleRoom = useTitleRoom(scrollY === undefined && !compact ? titleHeight : 0)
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
      {hasTitle && scrollY === undefined && (
        <LargeTitleContext.Provider value={titleState}>
          <LargeTitleSpacer />
        </LargeTitleContext.Provider>
      )}
      {children}
    </Scroller>
  )
  const revealable = (pull: PullScrollProps) => <FieldRevealContext.Provider value={revealField}>{list(pull)}</FieldRevealContext.Provider>
  const scroller = (
    <PullToRefresh onRefresh={onRefresh} top={titleHeight}>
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
      // Filet haut permanent (2026-11-19), défilement ou non.
      // 16 pt de plus que la zone sûre : le dernier bouton reste à portée de pouce.
      style={{ paddingBottom: safeBottom + tokens.space[5], borderTopWidth: HAIRLINE, borderTopColor: colors.border }}
      onLayout={stickyBottomBar ? (event) => setStickyHeight(event.nativeEvent.layout.height - safeBottom) : undefined}
    >
      <GlassBackground />
      {bottomBar}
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
  const chrome = hasTitle ? (
    // Sans fond ni toucher propres : sous un bloc collé, la liste occupe la place du grand titre.
    <Animated.View pointerEvents="box-none" collapsable={false} style={[{ zIndex: 30, elevation: 1, shadowColor: 'transparent' }, hasSticky && lift.barStyle]}>
      <View pointerEvents="box-none" accessibilityElementsHidden={searchActive} importantForAccessibility={searchActive ? 'no-hide-descendants' : 'auto'}>
        <MorphingHeader
          title={title}
          subtitle={subtitle}
          badge={badge}
          back={back}
          onBack={onBack}
          brand={brand}
          collapsed={collapsed}
          actions={actions}
          scrollY={titleOffset}
          followsPull={titleFollowsPull}
        />
      </View>
      {hasSticky && <View pointerEvents="none" style={{ height: overlap }} />}
      {hasSticky && <Animated.View style={[{ backgroundColor: colors.bg }, accessoryStyle]}>{sticky}</Animated.View>}
    </Animated.View>
  ) : (
    <View collapsable={false} style={{ paddingTop: screenTop, zIndex: 30, elevation: 1, shadowColor: 'transparent' }}>
      {header}
      {sticky}
    </View>
  )

  return (
    <TopBannerFrame style={{ backgroundColor: colors.bg }}>
      <KeyboardGapContext.Provider value={keyboardGap}>
        {hasSticky ? (
          // Découpé sous la bande du haut : le bloc qui monte ne passe jamais dessus.
          <View style={{ flex: 1, overflow: 'hidden' }}>
            {chrome}
            <Animated.View style={[{ flex: 1, marginTop: -overlap, marginBottom: -lift.overflow }, lift.contentStyle]}>{content}</Animated.View>
            {/* La barre d'état reste opaque au-dessus de ce qui monte. */}
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: 0,
                height: screenTop,
                backgroundColor: colors.bg,
                zIndex: 40,
                elevation: 2,
                shadowColor: 'transparent',
              }}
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
      </KeyboardGapContext.Provider>
    </TopBannerFrame>
  )
}
