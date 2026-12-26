import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { I18nManager, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native'
import Animated, { Extrapolation, interpolate, useAnimatedRef, useAnimatedStyle, useDerivedValue, useScrollOffset, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { CaretLeftIcon, CaretRightIcon } from '../icons'
import { useReducedMotion } from '../motion'
import { IconButton } from '../primitives/icon-button'
import { useTheme } from '../theme/theme-provider'
import { fontFace } from '../theme/fonts'
import { tokens } from '../tokens.generated'
import { HeaderSeparator } from './header-separator'
import { compactHeaderEdge } from './header-geometry'
import { StickyHeaderContext } from './sticky-header'
import { useScreenTopInset } from './top-banner'
import { useT } from '@/lib/i18n'

/** Barre fixe d'un écran à grand titre (`navigation.md` § MorphingHeader). */
export const MORPHING_BAR_HEIGHT = 44
/** Grand titre 34 Bold, réduit de moitié dans la barre : 17. */
const TITLE_SIZE = 34
const TITLE_LINE = 41
const COLLAPSED_SCALE = 0.5
/** Sous-titre 15, réduit à 13 dans la barre. */
const SUBTITLE_SIZE = 15
const SUBTITLE_LINE = 20
const SUBTITLE_SCALE = 13 / 15
/** La barre ne grandit pas : le titre suit le texte système moins loin que le reste de l'app. */
const TITLE_MAX_FONT_SCALE = 1.2
const TITLE_PADDING = 11
/** Tiré vers le bas : course au bout de laquelle le titre a atteint sa plus grande taille. */
const PULL_RANGE = 100
const PULL_SCALE = 1.08
/** Part du repli pendant laquelle un titre trop large rétrécit pour passer sous les actions de droite. */
const FIT_RANGE = 0.3

const GUTTER = tokens.space[5]
const LEFT_EDGE = tokens.space[3]
const RIGHT_EDGE = tokens.space[4]
const GAP = tokens.space[3]
/** Écart entre l'action de gauche (retour) et le titre replié. */
const TITLE_GAP = tokens.space[2]

/** Le chevron de retour suit le sens de lecture : miroir en RTL. */
const BackIcon = I18nManager.isRTL ? CaretRightIcon : CaretLeftIcon

/** Hauteur de la zone du grand titre, qui est aussi la course du repli. */
export function useLargeTitleHeight(subtitle = false) {
  const { fontScale } = useWindowDimensions()
  const scale = Math.min(fontScale, TITLE_MAX_FONT_SCALE)
  return Math.ceil(TITLE_LINE * scale) + TITLE_PADDING + (subtitle ? Math.ceil(SUBTITLE_LINE * scale) : 0)
}

export interface LargeTitleState {
  /** Défilement qui pilote le titre : les listes et les onglets de l'écran y publient le leur. */
  scrollY: SharedValue<number>
  height: number
  /** 1 : titre tenu replié (clavier ouvert), sa place est rendue au contenu. */
  collapsed: SharedValue<number>
}

/** Posé par `Screen` autour de son contenu : listes, onglets et tiré se branchent seuls sur le grand titre. */
export const LargeTitleContext = createContext<LargeTitleState | null>(null)

/** Place du grand titre en tête du contenu défilant (les onglets de `TabsScrollView` la posent seuls). */
export function LargeTitleSpacer() {
  const title = useContext(LargeTitleContext)
  const fallback = useLargeTitleHeight()
  const height = title?.height ?? fallback
  const collapsed = title?.collapsed
  const style = useAnimatedStyle(() => ({ height: height * (1 - (collapsed?.value ?? 0)) }), [height, collapsed])
  return <Animated.View style={style} />
}

/**
 * Défilement d'une liste lu sur le thread UI : `ref` se pose sur la vue native qui défile, `scrollY` pilote le
 * `MorphingHeader`.
 */
export function useLargeTitleScroll(offset?: SharedValue<number>) {
  const ref = useAnimatedRef<Animated.ScrollView>()
  const own = useSharedValue(0)
  const scrollY = offset ?? own
  useScrollOffset(ref, scrollY)
  return { ref, scrollY }
}

export interface MorphingHeaderProps {
  title: string
  /** Contexte de la page sous le titre ; il le suit dans la barre. */
  subtitle?: string
  /** Après le titre, réduit avec lui (badge Premium). */
  badge?: ReactNode
  /** Défilement du contenu (négatif au rebond d'iOS), quelle que soit sa source. */
  scrollY: SharedValue<number>
  /** Nom de la page précédente : pose le chevron de retour, à la place de `leftAction`. */
  back?: string
  onBack?: () => void
  leftAction?: ReactNode
  rightAction?: ReactNode
  /** Logo dans la barre au repos : il s'efface quand le titre y arrive (Accueil). */
  brand?: ReactNode
  /** Au rebond, le titre descend avec le contenu. `false` quand le bloc d'en-tête reste en place (tiré, onglets). */
  followsPull?: boolean
  /** Filet sous la barre une fois le titre replié. `false` quand un élément collé sous la barre le porte. */
  separator?: boolean
  /** De 0 à 1, repli imposé quel que soit le défilement (clavier). */
  collapsed?: SharedValue<number>
}

/**
 * Grand titre iOS : **un seul** texte qui monte dans la barre et rétrécit avec le défilement, **toujours aligné à
 * gauche** (après le retour, sinon à la marge). La zone du grand titre déborde sous la barre, par-dessus le contenu,
 * qui lui réserve sa place (`LargeTitleSpacer`) ; elle ne prend aucun toucher. Tout est calculé sur le thread UI, en
 * transformations seules.
 */
export function MorphingHeader({
  title,
  subtitle,
  badge,
  scrollY,
  back,
  onBack,
  leftAction,
  rightAction,
  brand,
  followsPull = true,
  separator = true,
  collapsed,
}: MorphingHeaderProps) {
  const t = useT()
  const { colors } = useTheme()
  const reduced = useReducedMotion()
  const top = useScreenTopInset()
  const window = useWindowDimensions()
  const hasSubtitle = Boolean(subtitle)
  const height = useLargeTitleHeight(hasSubtitle)
  const fontScale = Math.min(window.fontScale, TITLE_MAX_FONT_SCALE)
  const sticky = useContext(StickyHeaderContext)
  const [barWidth, setBarWidth] = useState(window.width)
  const [leftWidth, setLeftWidth] = useState(0)
  const [rightWidth, setRightWidth] = useState(0)
  const textWidth = useSharedValue(0)

  const leading = back === undefined ? leftAction : <IconButton icon={BackIcon} label={t('ds.backTo', { back })} onPress={onBack} />
  const left = leading ? LEFT_EDGE + leftWidth : 0
  const right = rightAction ? RIGHT_EDGE + rightWidth : 0
  const collapsedX = left > 0 ? left + TITLE_GAP : GUTTER
  const collapsedRoom = barWidth - collapsedX - (right > 0 ? right + GAP : GUTTER)
  // Un texte long est tronqué dès sa grande taille, à ce que la barre saura loger une fois réduit.
  const maxWidth = Math.min(barWidth - 2 * GUTTER, collapsedRoom / COLLAPSED_SCALE)

  const progress = useDerivedValue(() => Math.max(interpolate(scrollY.value, [0, height], [0, 1], Extrapolation.CLAMP), collapsed?.value ?? 0), [height, collapsed])

  // Centres des deux lignes, au repos et repliées, comptés depuis le haut de la barre.
  const titleLine = TITLE_LINE * fontScale
  const subtitleLine = hasSubtitle ? SUBTITLE_LINE * fontScale : 0
  const padding = (height - titleLine - subtitleLine) / 2
  const collapsedBlock = titleLine * COLLAPSED_SCALE + subtitleLine * SUBTITLE_SCALE
  const collapsedTop = (MORPHING_BAR_HEIGHT - collapsedBlock) / 2
  const titleRise = MORPHING_BAR_HEIGHT + padding + titleLine / 2 - (collapsedTop + (titleLine * COLLAPSED_SCALE) / 2)
  const subtitleRise =
    MORPHING_BAR_HEIGHT + padding + titleLine + subtitleLine / 2 - (collapsedTop + titleLine * COLLAPSED_SCALE + (subtitleLine * SUBTITLE_SCALE) / 2)

  const titleStyle = useAnimatedStyle(() => {
    const y = scrollY.value
    const p = progress.value
    let scale = p > 0 ? 1 - p * (1 - COLLAPSED_SCALE) : interpolate(y, [-PULL_RANGE, 0], [reduced ? 1 : PULL_SCALE, 1], Extrapolation.CLAMP)
    // Retour à gauche : le titre s'en écarte avant d'arriver à sa hauteur.
    const across = 1 - (1 - p) * (1 - p)
    const x = across * (collapsedX - GUTTER)
    if (right > 0 && textWidth.value > 0) {
      const fit = (barWidth - right - GAP - GUTTER - x) / textWidth.value
      if (fit < scale) scale = interpolate(p, [0, FIT_RANGE], [scale, Math.max(COLLAPSED_SCALE, fit)], Extrapolation.CLAMP)
    }
    const follow = followsPull ? Math.max(0, -y) : 0
    return { transform: [{ translateX: x }, { translateY: follow - p * titleRise }, { scale }] }
  }, [reduced, barWidth, collapsedX, right, followsPull, titleRise])

  const subtitleStyle = useAnimatedStyle(() => {
    const p = progress.value
    const across = 1 - (1 - p) * (1 - p)
    const follow = followsPull ? Math.max(0, -scrollY.value) : 0
    return {
      transform: [{ translateX: across * (collapsedX - GUTTER) }, { translateY: follow - p * subtitleRise }, { scale: 1 - p * (1 - SUBTITLE_SCALE) }],
    }
  }, [collapsedX, followsPull, subtitleRise])

  const brandStyle = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 0.5], [1, 0], Extrapolation.CLAMP) }))

  // Onglets collés sous la barre : le filet est sous eux (`navigation.md` § Séparateurs du chrome).
  const edge = useDerivedValue(() => compactHeaderEdge(progress.value) * (1 - (sticky?.docking.value ?? 0)))

  const onTitleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      textWidth.value = event.nativeEvent.layout.width
    },
    [textWidth],
  )

  return (
    <View style={{ paddingTop: top, backgroundColor: colors.bg, zIndex: 1 }} onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)}>
      <View style={{ height: MORPHING_BAR_HEIGHT, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View onLayout={(event) => setLeftWidth(event.nativeEvent.layout.width)} style={{ flexDirection: 'row', alignItems: 'center', gap: GAP, marginLeft: LEFT_EDGE }}>
          {leading}
        </View>
        {brand && (
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: GUTTER }, brandStyle]}>
            {brand}
          </Animated.View>
        )}
        <View onLayout={(event) => setRightWidth(event.nativeEvent.layout.width)} style={{ flexDirection: 'row', alignItems: 'center', gap: GAP, marginRight: RIGHT_EDGE }}>
          {rightAction}
        </View>
      </View>
      {separator && <HeaderSeparator progress={edge} />}
      <View pointerEvents="none" style={{ position: 'absolute', top: top + MORPHING_BAR_HEIGHT, left: GUTTER, right: 0, height, paddingTop: padding, alignItems: 'flex-start' }}>
        <Animated.View
          onLayout={onTitleLayout}
          style={[{ maxWidth, height: titleLine, flexDirection: 'row', alignItems: 'center', gap: GAP, transformOrigin: 'left center' }, titleStyle]}
        >
          <Animated.Text
            accessibilityRole="header"
            numberOfLines={1}
            maxFontSizeMultiplier={TITLE_MAX_FONT_SCALE}
            style={{
              flexShrink: 1,
              color: colors.text,
              fontFamily: fontFace('Geist', '700'),
              fontSize: TITLE_SIZE,
              lineHeight: TITLE_LINE,
              letterSpacing: tokens.typography.largeTitle.letterSpacing,
              includeFontPadding: false,
            }}
          >
            {title}
          </Animated.Text>
          {badge}
        </Animated.View>
        {hasSubtitle && (
          <Animated.Text
            numberOfLines={1}
            maxFontSizeMultiplier={TITLE_MAX_FONT_SCALE}
            style={[
              {
                maxWidth: Math.min(barWidth - 2 * GUTTER, collapsedRoom / SUBTITLE_SCALE),
                color: colors.muted,
                fontFamily: fontFace('Geist', '400'),
                fontSize: SUBTITLE_SIZE,
                lineHeight: SUBTITLE_LINE,
                includeFontPadding: false,
                transformOrigin: 'left center',
              },
              subtitleStyle,
            ]}
          >
            {subtitle}
          </Animated.Text>
        )}
      </View>
    </View>
  )
}
