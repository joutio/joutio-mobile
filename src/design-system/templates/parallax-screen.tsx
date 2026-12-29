import { collapseScale, collapseWidth, easeOutQuad, heroHold, heroImageTransform, heroScroll } from '../lib/hero-transform'
import { GlassBackground } from '../atoms/glass'
import { TopBannerFrame, useScreenTopInset } from '../organisms/top-banner'
import { PullIndicator, PullToRefresh, usePullRefresh, useRefreshHold, type PullScrollProps } from '../organisms/pull-to-refresh'
import { useBottomInset } from '../lib/tab-bar-inset'
import { FloatingSlot } from '../atoms/floating-slot'
import { Image } from 'expo-image'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { Platform, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type AnimatedRef,
  type SharedValue,
  useDerivedValue,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { CaretLeftIcon, type Icon } from '../icons'
import { useReducedMotion } from '../motion'
import { CountBadge } from '../atoms/count-badge'
import { PressableScale } from '../atoms/pressable-scale'
import { Text } from '../atoms/text'
import { PlayerName } from '../molecules/player-name'
import { alpha } from '../theme/color'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { TOP_BAR_HEIGHT } from '../lib/top-bar'
import { OfficialBadge } from '../atoms/premium-badge'
import { HAIRLINE } from '../theme/hairline'
import { Skeleton } from '../atoms/skeleton'
import { useTransitionDone } from '../lib/use-transition-done'
import { useT } from '@/lib/i18n'

/** Hauteur de la zone image, safe area comprise (`fiche-sujet.md` § 1). */
export const HERO_HEIGHT = 320
/** Sans contenu, hauteur sous laquelle l'image ne cède plus : la barre, un grand avatar et le titre. */
const HERO_MIN_HEIGHT = 300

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
  const left = useSharedValue<number>(tokens.space[5])
  const width = useSharedValue(0)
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
  // La rangée du titre, dans le bloc posé à la marge : sa place au repos sur l'image.
  const onRowLayout = useCallback(
    (event: LayoutChangeEvent) => {
      left.value = tokens.space[5] + event.nativeEvent.layout.x
      width.value = event.nativeEvent.layout.width
    },
    [left, width],
  )
  return useMemo(
    () => ({ blockTop, start, length, offset, left, width, onBlockLayout, onTitleLayout, onRowLayout }),
    [blockTop, start, length, offset, left, width, onBlockLayout, onTitleLayout, onRowLayout],
  )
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

/** Fondu de l'image vers le fond, en bas de la bannière. */
export const heroFadeGradient = (bg: string) => `linear-gradient(to top, ${bg}, ${alpha(bg, 0.4)}, transparent)`

/**
 * Lisibilité de la barre d'état : épinglé à l'écran (pas dans le contenu), le voile reste en place au rebond et s'efface
 * quand la barre compacte devient opaque.
 */
export function StatusBarScrim({ progress, style }: { progress: SharedValue<number>; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme()
  const fading = useAnimatedStyle(() => ({ opacity: 1 - progress.value }))
  return (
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
        style,
        fading,
      ]}
    />
  )
}

/** Vrai une fois le défilement passé `dockLine`. Le JS n'est prévenu qu'au passage, jamais à chaque image. */
export function useDocked(scroll: SharedValue<number>, dockLine: number) {
  const [docked, setDocked] = useState(false)
  useAnimatedReaction(
    () => scroll.value > dockLine,
    (next, previous) => {
      if (next !== previous) scheduleOnRN(setDocked, next)
    },
    [dockLine],
  )
  return docked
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
 * thème sur la barre. À utiliser dans `actions`.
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
        // Désactivé : pastille pleine et icône atténuée, sur l'image comme sur la barre.
        style={[
          { width: 44, height: 44, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
          disabled ? { backgroundColor: colors.raised } : background,
        ]}
      >
        <Animated.View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }, onImage]}>
          <IconComponent size={22} weight={filled ? 'fill' : 'regular'} color={disabled ? colors.muted : colors.onMedia} />
        </Animated.View>
        <Animated.View style={onBar}>
          <IconComponent size={22} weight={filled ? 'fill' : 'regular'} color={disabled ? colors.muted : colors.text} />
        </Animated.View>
        {badge !== undefined && <CountBadge count={badge} outlined style={{ position: 'absolute', top: -tokens.space[2], right: -tokens.space[2] }} />}
      </Animated.View>
    </PressableScale>
  )
}

export interface CompactBarRowProps {
  back?: boolean
  onBack?: () => void
  actions?: ReactNode
  /** Largeur des actions : le titre replié se tronque avant elles. */
  onRightWidth?: (width: number) => void
}

/** Rangée de la barre compacte : retour et actions. Le titre est celui de l'image (`MorphingHeroTitle`). */
export function CompactBarRow({ back = true, onBack, actions, onRightWidth }: CompactBarRowProps) {
  const t = useT()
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
        justifyContent: 'space-between',
        paddingLeft: tokens.space[3],
        paddingRight: tokens.space[4],
      }}
    >
      <View>{back && <ParallaxIconButton icon={CaretLeftIcon} label={t('topic.back')} onPress={onBack} />}</View>
      <View onLayout={(event) => onRightWidth?.(event.nativeEvent.layout.width)} style={{ flexDirection: 'row', gap: tokens.space[3] }}>
        {actions}
      </View>
    </View>
  )
}

/** Titre d'image au repos (`title1`) et taille dans la barre. */
const HERO_TITLE_SCALE = 17 / tokens.typography.title1.fontSize
/** Course, avant d'atteindre la barre, sur laquelle le titre rétrécit et gagne sa place à gauche. */
const HERO_MORPH_RANGE = 80
/** Progression à laquelle il arrive à hauteur des actions. */
const HERO_FIT_AT = 0.5

/**
 * Les deux places du titre : `large` sur l'image, toute la largeur entre les marges ; `room` dans la barre, après le retour
 * (sinon à la marge) et avant les actions.
 */
function useHeroTitleRoom(back: boolean, rightWidth: number) {
  const { width: screen } = useWindowDimensions()
  const collapsedX = back ? tokens.space[3] + 44 + tokens.space[2] : tokens.space[5]
  const rightEdge = rightWidth > 0 ? rightWidth + tokens.space[4] + tokens.space[3] : tokens.space[5]
  const limit = screen - rightEdge
  return { collapsedX, limit, large: screen - 2 * tokens.space[5], room: limit - collapsedX }
}

interface HeroTitleProps {
  title: string
  premium?: boolean
  official?: boolean
  centered?: boolean
}

/** La rangée du titre : la même pour la place gardée sur l'image et pour le titre qui se déplace. */
function HeroTitleRow({ title, premium = false, official = false, centered = false }: HeroTitleProps) {
  if (premium) return <PlayerName name={title} premium badgeSize={22} variant="title1" justify={centered ? 'center' : 'flex-start'} />
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] }}>
      <Text variant="title1" align={centered ? 'center' : 'left'} numberOfLines={1} style={{ flexShrink: 1 }}>
        {title}
      </Text>
      {official && <OfficialBadge size={22} />}
    </View>
  )
}

/** Place du titre dans le bloc de l'image : mesurée, jamais peinte. L'en-tête porte déjà le nom accessible. */
export function HeroTitlePlaceholder({
  handoff: { onTitleLayout, onRowLayout },
  back,
  rightWidth,
  ...title
}: HeroTitleProps & { handoff: TitleHandoff; back: boolean; rightWidth: number }) {
  const { large } = useHeroTitleRoom(back, rightWidth)
  return (
    <View
      onLayout={onTitleLayout}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ alignSelf: 'stretch', alignItems: title.centered ? 'center' : 'flex-start', opacity: 0 }}
    >
      <View onLayout={onRowLayout} style={{ maxWidth: large }}>
        <HeroTitleRow {...title} />
      </View>
    </View>
  )
}

/**
 * Le **seul** titre visible d'un écran à image : posé sur l'image, il monte avec le contenu puis se range à gauche dans
 * la barre en rétrécissant (`navigation.md` § MorphingHeader). Couche sans toucher, au-dessus de la barre.
 */
export function MorphingHeroTitle({
  scroll,
  handoff: { blockTop, offset, length, left, width },
  back,
  rightWidth,
  ...title
}: HeroTitleProps & { scroll: SharedValue<number>; handoff: TitleHandoff; back: boolean; rightWidth: number }) {
  const screenTop = useScreenTopInset()
  const { collapsedX, limit, large, room } = useHeroTitleRoom(back, rightWidth)
  // Défilement auquel le milieu du titre atteint le milieu de la barre.
  const end = useDerivedValue(() => blockTop.value + offset.value + length.value / 2 - screenTop - TOP_BAR_HEIGHT / 2, [screenTop])
  const progress = useDerivedValue(() => interpolate(scroll.value, [end.value - HERO_MORPH_RANGE, end.value], [0, 1], 'clamp'))
  const scale = useDerivedValue(() => {
    // Tiré vers le bas, le titre suit l'image et garde sa taille.
    if (progress.value <= 0) return 1
    const reach = easeOutQuad(HERO_FIT_AT) * (collapsedX - left.value)
    // Ce que la barre montrera du titre : en montée, c'est cette largeur qui doit tenir à côté des actions.
    const shown = Math.min(width.value, room / HERO_TITLE_SCALE)
    const fit = shown > 0 ? (limit - left.value - reach) / shown : 1
    return collapseScale(progress.value, HERO_TITLE_SCALE, fit, HERO_FIT_AT)
  }, [collapsedX, limit, room])
  // À part des transformations : la largeur change par pas, et seulement pour un titre trop long (`collapseWidth`).
  const frame = useAnimatedStyle(() => {
    const given = collapseWidth(scale.value, HERO_TITLE_SCALE, large, room, width.value)
    // Entier sur l'image, le titre a sa propre largeur ; tronqué, celle qu'on lui donne, parfois plus grande dans la barre.
    const truncated = width.value >= large - 1
    return {
      left: left.value,
      top: blockTop.value + offset.value,
      width: truncated ? given : Math.min(Math.ceil(width.value), given),
      opacity: width.value > 0 ? 1 : 0,
    }
  }, [large, room])
  const motion = useAnimatedStyle(
    () => ({
      transform: [
        { translateX: easeOutQuad(progress.value) * (collapsedX - left.value) },
        { translateY: -Math.min(scroll.value, end.value) },
        { scale: scale.value },
      ],
    }),
    [collapsedX],
  )
  return (
    <Animated.View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[{ position: 'absolute', zIndex: 31, elevation: 2, shadowColor: 'transparent' }, frame]}
    >
      <Animated.View style={[{ transformOrigin: 'left center', alignItems: 'flex-start' }, motion]}>
        {/* Le cadre a déjà la place du titre, centré ou non. */}
        <HeroTitleRow {...title} centered={false} />
      </Animated.View>
    </Animated.View>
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
  /** Sujet officiel : `OfficialBadge` après le titre, sur l'image et dans la barre. */
  official?: boolean
  /** Au-dessus du titre, par exemple la catégorie. */
  eyebrow?: ReactNode
  /** Titre centré sur l'image, pour une identité plutôt qu'un sujet. */
  centered?: boolean
  /** `false` sur un onglet, qui n'a pas d'écran précédent. */
  back?: boolean
  onBack?: () => void
  /**
   * Actions de droite (`ParallaxIconButton`), visibles sur l'image comme sur la barre. Une fonction reçoit `docked`
   * (vrai quand le bloc d'actions de l'intro est passé sous la barre compacte), comme `CollapsibleTabsScreen`.
   */
  actions?: ReactNode | ((docked: boolean) => ReactNode)
  /** Position de défilement où `actions(docked)` passe à vrai ; par défaut, la fin de l'image. */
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
  /**
   * Absent : l'image et l'`intro` font tout l'écran. L'image cède alors la hauteur qui manque sur un petit écran, et l'écran ne
   * défile que si elle est à son minimum.
   */
  children?: ReactNode
}

/**
 * Écran à en-tête image **sans onglets** : l'image glisse en parallaxe (moitié du défilement) et se replie en barre
 * compacte. Avec des onglets, utiliser `CollapsibleTabsScreen` (une liste virtualisée par onglet).
 */
export function ParallaxScreen({
  heroHeight: wantedHeight = HERO_HEIGHT,
  image,
  title,
  premium = false,
  official = false,
  eyebrow,
  centered = false,
  back = true,
  onBack,
  actions,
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
  const [viewport, setViewport] = useState(0)
  const [rightWidth, setRightWidth] = useState(0)
  const [introHeight, setIntroHeight] = useState(0)
  const [bottomHeight, setBottomHeight] = useState(0)
  const hasContent = children !== undefined
  const room = viewport - bottomHeight - introHeight
  const heroHeight = hasContent || viewport === 0 ? wantedHeight : Math.min(wantedHeight, Math.max(HERO_MIN_HEIGHT, room))

  // Sous la bande du haut, la barre compacte n'a plus de safe area à couvrir.
  const barHeight = useScreenTopInset() + TOP_BAR_HEIGHT
  // Position du titre dans l'image, mesurée : la barre prend le relais au moment exact où il passe dessous.
  const handoff = useTitleHandoff(heroHeight, barHeight)
  const { start: titleStart, length: titleLength, onBlockLayout } = handoff

  // Android n'a pas de rebond à lire : le tiré et le zoom de l'image y sont natifs (`PullToRefresh`).
  const nativePull = Platform.OS === 'android'
  const refresh = usePullRefresh(nativePull ? undefined : onRefresh)
  const { offset: pullOffset, scrolling, release } = refresh
  const held = useRefreshHold(refresh.refreshing, pullOffset)
  const hold = held.held
  // Position visible du contenu.
  const shown = useDerivedValue(() => heroScroll(scroll.value, hold.value, heroHeight))
  const docked = useDocked(scroll, dockAt ?? heroHeight - barHeight)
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
  const actionsContent = typeof actions === 'function' ? actions(docked) : actions

  // Au tiré et pendant la lecture, l'image couvre la place que libère le contenu.
  const imageStyle = useAnimatedStyle(() => ({ transform: heroImageTransform(shown.value, reduced, heroHeight) }))
  // Le rebond d'iOS n'est pas borné, et la lecture retient le contenu : il se place au défilement visible (`heroScroll`).
  const contentStyle = useAnimatedStyle(() => ({ transform: [{ translateY: scroll.value - shown.value }] }))
  const barStyle = useAnimatedStyle(() => ({ opacity: progress.value }))

  const content = (pullProps: PullScrollProps) => (
    <Animated.ScrollView
      {...pullProps}
      ref={scrollRef}
      onScroll={onScroll}
      scrollEventThrottle={16}
      showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never"
      overScrollMode="never"
      alwaysBounceVertical={hasContent}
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
            <View style={[StyleSheet.absoluteFill, { experimental_backgroundImage: heroFadeGradient(colors.bg) }]} />
            <Animated.View
              onLayout={onBlockLayout}
              style={{
                position: 'absolute',
                left: tokens.space[5],
                right: tokens.space[5],
                bottom: tokens.space[4],
                gap: tokens.space[2],
                alignItems: centered ? 'center' : 'flex-start',
              }}
            >
              {eyebrow && (
                <HeroEyebrow scroll={scroll} handoff={handoff}>
                  {eyebrow}
                </HeroEyebrow>
              )}
              <HeroTitlePlaceholder handoff={handoff} back={back} rightWidth={rightWidth} title={title} premium={premium} official={official} centered={centered} />
            </Animated.View>
          </View>
        </View>
        {intro && (
          <View
            onLayout={hasContent ? undefined : (event) => setIntroHeight(event.nativeEvent.layout.height)}
            style={{ paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: tokens.space[hasContent ? 3 : 5] }}
          >
            {intro}
          </View>
        )}
        {/* Le contenu remplit au moins l'espace sous la barre compacte : assez pour replier, sans défilement à vide. */}
        {hasContent && (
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
        )}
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

          <FloatingSlot bottom={bottomBar ? 0 : safeBottom}>{floating}</FloatingSlot>

          <StatusBarScrim progress={progress} style={{ zIndex: 15 }} />

          <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: barHeight, zIndex: 20 }}>
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }, barStyle]} />
            <CompactBarRow back={back} onBack={onBack} actions={actionsContent} onRightWidth={setRightWidth} />
          </View>

          <MorphingHeroTitle scroll={shown} handoff={handoff} back={back} rightWidth={rightWidth} title={title} premium={premium} official={official} centered={centered} />

          {bottomBar && (
            <View
              onLayout={(event) => setBottomHeight(event.nativeEvent.layout.height)}
              style={{
                borderTopWidth: HAIRLINE,
                borderTopColor: colors.border,
                paddingHorizontal: tokens.space[5],
                paddingTop: tokens.space[3],
                paddingBottom: tokens.space[6] + safeBottom,
              }}
            >
              <GlassBackground />
              {bottomBar}
            </View>
          )}
        </View>
      </TopBannerFrame>
    </ParallaxProgressProvider>
  )
}
