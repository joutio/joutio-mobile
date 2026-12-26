import { compactHeaderEdge } from './header-geometry'
import { heroHold, heroImageTransform, heroScroll } from './hero-transform'
import { BottomBarBackground } from './glass'
import { TopBannerFrame, useScreenTopInset } from './top-banner'
import { HeaderSeparator } from './header-separator'
import { PullIndicator, PullToRefresh, usePullRefresh, useRefreshHold, type PullScrollProps } from './pull-to-refresh'
import { useBottomInset } from './tab-bar-inset'
import { Image } from 'expo-image'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { Platform, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type AnimatedRef,
  type AnimatedStyle,
  type SharedValue,
  useDerivedValue,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { CaretLeftIcon, type Icon } from '../icons'
import { useReducedMotion } from '../motion'
import { CountBadge } from '../primitives/icon-button'
import { PressableScale } from '../primitives/pressable-scale'
import { Text } from '../primitives/text'
import { PlayerName } from '../primitives/player-name'
import { alpha } from '../theme/color'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { TOP_BAR_HEIGHT } from './mobile-top-bar'
import { HAIRLINE } from '../theme/hairline'
import { Skeleton } from '../primitives/skeleton'
import { useTransitionDone } from './use-transition-done'
import { useT } from '@/lib/i18n'

/** Hauteur de la zone image, safe area comprise (`fiche-sujet.md` § 1). */
export const HERO_HEIGHT = 320

export { heroImageTransform }

/*
 * Courbes du Parallax Header de Reacticx (rit3zh/glow-ui, MIT), reprises en Reanimated. `y` est le défilement :
 * négatif quand on tire vers le bas (rebond iOS), positif quand on défile.
 */

/**
 * Passage du titre sous la barre compacte : il commence quand le haut du titre atteint le bas de la barre
 * (`start` = haut du titre − hauteur de la barre) et dure les 60 % de la hauteur du titre (`length`). Mesuré sur le titre
 * seul, sans le sur-titre ni l'avatar posés au-dessus dans le même bloc : `onBlockLayout` sur le bloc, `onTitleLayout`
 * sur le titre.
 */
export function useTitleHandoff(heroHeight: number, barHeight: number) {
  const blockTop = useSharedValue(heroHeight)
  const offset = useSharedValue(0)
  const length = useSharedValue(34)
  const start = useDerivedValue(() => blockTop.value + offset.value - barHeight)
  const onBlockLayout = useCallback(
    (event: LayoutChangeEvent) => {
      blockTop.value = event.nativeEvent.layout.y
    },
    [blockTop],
  )
  const onTitleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      offset.value = event.nativeEvent.layout.y
      length.value = event.nativeEvent.layout.height
    },
    [offset, length],
  )
  return useMemo(() => ({ start, length, offset, onBlockLayout, onTitleLayout }), [start, length, offset, onBlockLayout, onTitleLayout])
}

export type TitleHandoff = ReturnType<typeof useTitleHandoff>

/** Sur-titre ou avatar posé au-dessus du titre : il passe sous la barre avant lui et s'efface à ce passage. */
export function HeroEyebrow({ scroll, handoff: { start, offset }, children }: { scroll: SharedValue<number>; handoff: TitleHandoff; children: ReactNode }) {
  const style = useAnimatedStyle(() => ({ opacity: heroTitleOpacity(scroll.value, start.value - offset.value, Math.max(1, offset.value)) }))
  return <Animated.View style={style}>{children}</Animated.View>
}

/** Titre sur l'image : s'efface **uniquement** en passant sous la barre ; il reste visible au tiré et au rechargement. */
export function heroTitleOpacity(y: number, start: number, length: number) {
  'worklet'
  return interpolate(y, [start, start + length * 0.6], [1, 0], 'clamp')
}

/** Barre compacte (fond, titre, boutons) : apparaît sur les mêmes bornes, en fondu enchaîné avec le grand titre. */
export function compactBarProgress(y: number, start: number, length: number) {
  'worklet'
  return interpolate(y, [start, start + length * 0.6], [0, 1], 'clamp')
}

interface ParallaxContextValue {
  /** 0 sur l'image, 1 une fois la barre compacte opaque. */
  progress: SharedValue<number>
}

const ParallaxContext = createContext<ParallaxContextValue | null>(null)

/** Fournit la progression du repli aux `ParallaxIconButton` (aussi utilisé par `CollapsibleTabsScreen`). */
export function ParallaxProgressProvider({ progress, children }: { progress: SharedValue<number>; children: ReactNode }) {
  const value = useMemo(() => ({ progress }), [progress])
  return <ParallaxContext.Provider value={value}>{children}</ParallaxContext.Provider>
}

export interface ParallaxIconButtonProps {
  icon: Icon
  label: string
  onPress?: () => void
  /** Icône pleine, état actif (sujet suivi). Annoncé comme bouton bascule. */
  filled?: boolean
  disabled?: boolean
  /** Nombre (non lues) à l'angle de la pastille ; rien à 0. */
  badge?: number
}

/**
 * Bouton de `ParallaxScreen` : pastille sombre et icône blanche sur l'image, sans pastille et à la couleur du
 * thème sur la barre. À utiliser dans `right`.
 */
export function ParallaxIconButton({ icon: IconComponent, label, onPress, filled, disabled, badge }: ParallaxIconButtonProps) {
  const { colors, radius } = useTheme()
  const progress = useContext(ParallaxContext)?.progress
  // Calculées hors du worklet : `alpha` est une fonction JS.
  const scrim = colors.mediaScrim
  const clear = alpha(scrim, 0)
  const background = useAnimatedStyle(() => {
    const amount = progress?.value ?? 0
    return { backgroundColor: interpolateColor(amount, [0, 1], [scrim, clear]) }
  })
  const onBar = useAnimatedStyle(() => ({ opacity: progress?.value ?? 0 }))
  const onImage = useAnimatedStyle(() => ({ opacity: 1 - (progress?.value ?? 0) }))

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}, ${badge}` : label}
      accessibilityState={{ selected: filled, disabled }}
      disabled={disabled}
      pressedScale={0.94}
      onPress={onPress}
    >
      <Animated.View
        style={[{ width: 44, height: 44, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : 1 }, background]}
      >
        <Animated.View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }, onImage]}>
          <IconComponent size={22} weight={filled ? 'fill' : 'regular'} color={colors.onMedia} />
        </Animated.View>
        <Animated.View style={onBar}>
          <IconComponent size={22} weight={filled ? 'fill' : 'regular'} color={colors.text} />
        </Animated.View>
        {badge !== undefined && badge > 0 && <CountBadge count={badge} style={{ position: 'absolute', top: -2, right: -2 }} />}
      </Animated.View>
    </PressableScale>
  )
}

/** Course du titre qui monte dans la barre compacte. */
const TITLE_RISE = 12

export interface CompactBarRowProps {
  title: string
  /** Joueur Premium (Profil, Fiche joueur) : `PremiumBadge` après le titre. */
  premium?: boolean
  back?: boolean
  onBack?: () => void
  right?: ReactNode
  /** Titre à gauche, pour laisser la place à plusieurs actions. */
  titleStart?: boolean
  /** Opacité animée du titre (apparition de la barre). */
  titleStyle: AnimatedStyle<ViewStyle>
}

/**
 * Rangée de la barre compacte : retour, titre, actions. Le titre est **centré sur l'écran** (comme une barre
 * native), avec une marge égale à la plus large des deux zones d'actions, mesurées.
 */
export function CompactBarRow({ title, premium = false, back = true, onBack, right, titleStart = false, titleStyle }: CompactBarRowProps) {
  const t = useT()
  const progress = useContext(ParallaxContext)?.progress
  const reduced = useReducedMotion()
  // Le titre monte dans la barre pendant son fondu, au rythme du défilement.
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: reduced ? 0 : (1 - (progress?.value ?? 1)) * TITLE_RISE }] }))
  const [sides, setSides] = useState({ left: 44, right: 0 })
  const inset = Math.max(sides.left, sides.right) + tokens.space[4] + tokens.space[3]
  const label = premium ? (
    <PlayerName name={title} premium justify={titleStart ? 'flex-start' : 'center'} />
  ) : (
    <Text variant="headline" numberOfLines={1}>
      {title}
    </Text>
  )
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: TOP_BAR_HEIGHT,
        flexDirection: 'row',
        alignItems: 'center',
        gap: tokens.space[3],
        paddingHorizontal: tokens.space[4],
      }}
    >
      <View onLayout={(event) => setSides((value) => ({ ...value, left: event.nativeEvent.layout.width }))} style={{ minWidth: 44, alignItems: 'flex-start' }}>
        {back && <ParallaxIconButton icon={CaretLeftIcon} label={t('topic.back')} onPress={onBack} />}
      </View>
      {titleStart ? (
        <Animated.View style={[{ flex: 1, minWidth: 0 }, titleStyle, rise]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {label}
        </Animated.View>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      <View
        onLayout={(event) => setSides((value) => ({ ...value, right: event.nativeEvent.layout.width }))}
        style={{ flexDirection: 'row', gap: tokens.space[3] }}
      >
        {right}
      </View>
      {!titleStart && (
        <Animated.View
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', paddingHorizontal: inset }, titleStyle, rise]}
        >
          {label}
        </Animated.View>
      )}
    </View>
  )
}

export interface ParallaxScreenProps {
  /** Hauteur de la bannière ; permet d’agrandir une identité sans remonter son avatar. */
  heroHeight?: number
  /** Absente : fond uni, pour une bannière facultative. */
  image?: string | number
  title: string
  /** Joueur Premium (Fiche joueur) : `PremiumBadge` après le titre, sur l'image et dans la barre. */
  premium?: boolean
  /** Au-dessus du titre, par exemple la catégorie. */
  eyebrow?: ReactNode
  /** Titre centré sur l'image, pour une identité plutôt qu'un sujet. */
  centered?: boolean
  /** Titre de la barre compacte à gauche, pour laisser la place à plusieurs actions. */
  barTitleStart?: boolean
  /** `false` sur un onglet, qui n'a pas d'écran précédent. */
  back?: boolean
  onBack?: () => void
  /**
   * Actions de droite (`ParallaxIconButton`), visibles sur l'image comme sur la barre. Une fonction reçoit `docked`
   * (vrai quand le bloc d'actions de l'intro est passé sous la barre compacte), comme `CollapsibleTabsScreen`.
   */
  right?: ReactNode | ((docked: boolean) => ReactNode)
  /** Position de défilement où `right(docked)` passe à vrai ; par défaut, la fin de l'image. */
  dockAt?: number
  /** Sous l'image : défile avec elle. */
  intro?: ReactNode
  /** Bouton flottant, posé en bas à droite du contenu. */
  floating?: ReactNode
  /** Actions principales, fixes en bas. */
  bottomBar?: ReactNode
  style?: StyleProp<ViewStyle>
  /** Accès au défilement (retour en haut, positionnement). */
  scrollRef?: AnimatedRef<Animated.ScrollView>
  /** Tirer pour rafraîchir (2026-11-07) : l'indicateur reste affiché jusqu'à la fin de la promesse. */
  onRefresh?: () => Promise<unknown> | void
  children: ReactNode
}

/**
 * Écran à en-tête image **sans onglets** : l'image glisse en parallaxe (moitié du défilement) et se replie en barre
 * compacte. Avec des onglets, utiliser `CollapsibleTabsScreen` (une liste virtualisée par onglet).
 */
export function ParallaxScreen({
  heroHeight = HERO_HEIGHT,
  image,
  title,
  premium = false,
  eyebrow,
  centered = false,
  barTitleStart = false,
  back = true,
  onBack,
  right,
  dockAt,
  intro,
  floating,
  bottomBar,
  style,
  scrollRef,
  onRefresh,
  children,
}: ParallaxScreenProps) {
  const { colors } = useTheme()
  const safeBottom = useBottomInset()
  // Contenu après l'animation d'entrée : l'écran s'ouvre tout de suite, des squelettes à la place.
  const ready = useTransitionDone()
  const reduced = useReducedMotion()
  const scroll = useSharedValue(0)
  const progress = useSharedValue(0)
  const [docked, setDocked] = useState(false)
  const [viewport, setViewport] = useState(0)

  // Sous la bande du haut, la barre compacte n'a plus de safe area à couvrir.
  const barHeight = useScreenTopInset() + TOP_BAR_HEIGHT
  // Position du titre dans l'image, mesurée : la barre prend le relais au moment exact où il passe dessous.
  const handoff = useTitleHandoff(heroHeight, barHeight)
  const { start: titleStart, length: titleLength, onBlockLayout, onTitleLayout } = handoff

  // Android n'a pas de rebond à lire : le tiré et le zoom de l'image y sont natifs (`PullToRefresh`).
  const nativePull = Platform.OS === 'android'
  const refresh = usePullRefresh(nativePull ? undefined : onRefresh)
  const { offset: pullOffset, scrolling, release } = refresh
  const held = useRefreshHold(refresh.refreshing, pullOffset)
  const hold = held.held
  // Position visible du contenu.
  const shown = useDerivedValue(() => heroScroll(scroll.value, hold.value, heroHeight))
  // Le JS n'est prévenu qu'au passage du seuil, jamais à chaque image.
  const dockLine = dockAt ?? heroHeight - barHeight
  useAnimatedReaction(
    () => scroll.value > dockLine,
    (next, previous) => {
      if (next !== previous) scheduleOnRN(setDocked, next)
    },
    [dockLine],
  )
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scroll.value = event.contentOffset.y
      progress.value = compactBarProgress(event.contentOffset.y, titleStart.value, titleLength.value)
      pullOffset.value = event.contentOffset.y
    },
    onBeginDrag: () => {
      scrolling.value = true
    },
    onEndDrag: (event) => {
      scrolling.value = false
      scheduleOnRN(release, -event.contentOffset.y)
    },
  })
  const rightContent = typeof right === 'function' ? right(docked) : right

  // Au tiré et pendant la lecture, l'image couvre la place que libère le contenu.
  const imageStyle = useAnimatedStyle(() => ({ transform: heroImageTransform(shown.value, reduced, heroHeight) }))
  // Le rebond d'iOS n'est pas borné, et la lecture retient le contenu : il se place au défilement visible (`heroScroll`).
  const contentStyle = useAnimatedStyle(() => ({ transform: [{ translateY: scroll.value - shown.value }] }))
  const titleStyle = useAnimatedStyle(() => ({ opacity: heroTitleOpacity(scroll.value, titleStart.value, titleLength.value) }))
  const separator = useDerivedValue(() => compactHeaderEdge(progress.value))
  const barStyle = useAnimatedStyle(() => ({ opacity: progress.value }))
  const statusScrim = useAnimatedStyle(() => ({ opacity: 1 - progress.value }))

  const content = (pullProps: PullScrollProps) => (
    <Animated.ScrollView
      {...pullProps}
      ref={scrollRef}
      onScroll={onScroll}
      scrollEventThrottle={16}
      showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never"
      overScrollMode="never"
      alwaysBounceVertical
    >
      <Animated.View style={contentStyle}>
        {/* Découpe qui déborde vers le haut : l'image zoomée couvre l'espace libéré au-dessus. */}
        <View style={{ marginTop: -heroHeight * 4, paddingTop: heroHeight * 4, overflow: 'hidden' }}>
          <View style={{ height: heroHeight, backgroundColor: colors.surface }} accessible accessibilityRole="header" accessibilityLabel={title}>
            {/* Sans image, le fond uni continue au-dessus : descendu, il ne laisse pas de bande à la couleur de la page. */}
            {image === undefined && (
              <View style={{ position: 'absolute', left: 0, right: 0, bottom: '100%', height: heroHeight, backgroundColor: colors.surface }} />
            )}
            {image !== undefined && (
              <Animated.View style={[StyleSheet.absoluteFill, imageStyle]}>
                {/* Zoomée par le natif au tiré d'Android : aucun style animé ici. */}
                <View nativeID="joutio-hero" collapsable={false} style={StyleSheet.absoluteFill}>
                  <Image source={image} contentFit="cover" style={StyleSheet.absoluteFill} />
                </View>
              </Animated.View>
            )}
            {/* Fondu vers le fond en bas ; en haut, la barre d'état reste lisible sur n'importe quelle image. */}
            <View
              style={[
                StyleSheet.absoluteFill,
                { experimental_backgroundImage: `linear-gradient(to top, ${colors.bg}, ${alpha(colors.bg, 0.4)}, transparent)` },
              ]}
            />
            <Animated.View
              onLayout={onBlockLayout}
              style={[
                {
                  position: 'absolute',
                  left: tokens.space[5],
                  right: tokens.space[5],
                  bottom: tokens.space[4],
                  gap: tokens.space[2],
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
                  <Text variant="title1" align={centered ? 'center' : 'left'}>
                    {title}
                  </Text>
                )}
              </View>
            </Animated.View>
          </View>
        </View>
        {intro && <View style={{ paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: tokens.space[3] }}>{intro}</View>}
        {/* Le contenu remplit au moins l'espace sous la barre compacte : assez pour replier, sans défilement à vide. */}
        <View style={{ minHeight: Math.max(0, viewport - barHeight), paddingBottom: bottomBar ? 0 : safeBottom }}>
          {ready ? (
            children
          ) : (
            <View style={{ gap: tokens.space[4], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2] }}>
              <Skeleton shape="row" />
              <Skeleton shape="card" />
            </View>
          )}
        </View>
      </Animated.View>
    </Animated.ScrollView>
  )

  return (
    <ParallaxProgressProvider progress={progress}>
      <TopBannerFrame style={[{ backgroundColor: colors.bg }, style]}>
        <View style={{ flex: 1 }} onLayout={(event) => setViewport(event.nativeEvent.layout.height)}>
          {nativePull ? (
            <PullToRefresh onRefresh={onRefresh} top={barHeight} hero={{ height: heroHeight, hold: heroHold(heroHeight) }}>
              {content}
            </PullToRefresh>
          ) : (
            content({})
          )}

          {!nativePull && onRefresh && <PullIndicator pull={refresh.pull} refreshing={refresh.refreshing} top={barHeight} scroll={shown} />}

          {floating && <View style={{ position: 'absolute', right: tokens.space[5], bottom: tokens.space[5] }}>{floating}</View>}

          {/* Lisibilité de la barre d'état : épinglé à l'écran (pas dans le contenu), il reste en place au rebond et
            s'efface quand la barre compacte devient opaque. */}
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                left: 0,
                right: 0,
                top: 0,
                height: 112,
                zIndex: 15,
                experimental_backgroundImage: `linear-gradient(to bottom, ${alpha(colors.bg, 0.8)}, transparent)`,
              },
              statusScrim,
            ]}
          />

          <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: barHeight, zIndex: 20 }}>
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }, barStyle]} />
            <HeaderSeparator progress={separator} />
            <CompactBarRow title={title} premium={premium} back={back} onBack={onBack} right={rightContent} titleStart={barTitleStart} titleStyle={barStyle} />
          </View>

          {bottomBar && (
            <View
              style={{
                borderTopWidth: HAIRLINE,
                borderTopColor: colors.border,
                paddingHorizontal: tokens.space[5],
                paddingTop: tokens.space[3],
                paddingBottom: tokens.space[3] + safeBottom,
              }}
            >
              <BottomBarBackground />
              {bottomBar}
            </View>
          )}
        </View>
      </TopBannerFrame>
    </ParallaxProgressProvider>
  )
}
