import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { I18nManager, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native'
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedRef,
  useAnimatedStyle,
  useDerivedValue,
  useScrollOffset,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated'
import { CaretLeftIcon, CaretRightIcon } from '../icons'
import { IconButton } from '../atoms/icon-button'
import { useTheme } from '../theme/theme-provider'
import { fontFace } from '../theme/fonts'
import { tokens } from '../tokens.generated'
import { collapseScale, easeOutQuad } from '../lib/hero-transform'
import { TOP_BAR_HEIGHT } from '../lib/top-bar'
import { useScreenTopInset } from './top-banner'
import { useT } from '@/lib/i18n'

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
/** Progression du repli à laquelle le titre arrive à hauteur des actions de droite : il doit alors tenir à côté. */
const FIT_AT = 0.3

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

export interface ScreenHeadState {
  /** Défilement qui pilote le titre : les listes et les onglets de l'écran y publient le leur. */
  scrollY: SharedValue<number>
  /** Barre du haut, zone sûre comprise, que le contenu défilant passe dessous ; 0 si l'écran la réserve lui-même. */
  bar: number
  /** Zone du grand titre. */
  height: number
  /** Bloc collé sous la barre (`Screen` `sticky`). */
  sticky: number
  /** 1 : titre tenu replié (clavier ouvert), sa place est rendue au contenu. */
  collapsed: SharedValue<number>
  /** Débord du flou de la barre : réduit quand des onglets viennent se coller dessous. */
  tail: SharedValue<number>
}

/** Posé par `Screen` autour de son contenu : listes, onglets et tiré se branchent seuls sur la barre et le titre. */
export const ScreenHeadContext = createContext<ScreenHeadState | null>(null)

/**
 * Place de la barre, du grand titre et du bloc collé en tête du contenu défilant, qui passe dessous (les onglets de
 * `TabsScrollView` la posent seuls).
 */
export function ScreenHeadSpacer() {
  const head = useContext(ScreenHeadContext)
  const bar = head?.bar ?? 0
  const height = head?.height ?? 0
  const sticky = head?.sticky ?? 0
  const collapsed = head?.collapsed
  const style = useAnimatedStyle(() => ({ height: bar + sticky + height * (1 - (collapsed?.value ?? 0)) }), [bar, sticky, height, collapsed])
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
  /** Nom de la page précédente : pose le chevron de retour. */
  back?: string
  onBack?: () => void
  /** Boutons à droite de la barre, sans fond : le titre replié tient à côté d'eux. */
  actions?: ReactNode
  /** Logo dans la barre au repos : il s'efface quand le titre y arrive (Accueil). */
  brand?: ReactNode
  /** Au rebond, le titre descend avec le contenu. `false` quand le bloc d'en-tête reste en place (tiré, onglets). */
  followsPull?: boolean
  /** De 0 à 1, repli imposé quel que soit le défilement (clavier). */
  collapsed?: SharedValue<number>
}

/**
 * Grand titre iOS : **un seul** texte qui monte dans la barre et rétrécit avec le défilement, **toujours aligné à
 * gauche** (après le retour, sinon à la marge). La zone du grand titre déborde sous la barre, par-dessus le contenu,
 * qui lui réserve sa place (`ScreenHeadSpacer`) ; elle ne prend aucun toucher. Tout est calculé sur le thread UI, en
 * transformations seules.
 */
export function MorphingHeader({ title, subtitle, badge, scrollY, back, onBack, actions, brand, followsPull = true, collapsed }: MorphingHeaderProps) {
  const t = useT()
  const { colors } = useTheme()
  const top = useScreenTopInset()
  const window = useWindowDimensions()
  const hasSubtitle = Boolean(subtitle)
  const height = useLargeTitleHeight(hasSubtitle)
  const fontScale = Math.min(window.fontScale, TITLE_MAX_FONT_SCALE)
  const [barWidth, setBarWidth] = useState(window.width)
  const [leftWidth, setLeftWidth] = useState(0)
  const [rightWidth, setRightWidth] = useState(0)
  const textWidth = useSharedValue(0)

  const leading = back === undefined ? null : <IconButton icon={BackIcon} label={t('ds.backTo', { back })} onPress={onBack} />
  const left = leading ? LEFT_EDGE + leftWidth : 0
  const right = actions ? RIGHT_EDGE + rightWidth : 0
  const collapsedX = left > 0 ? left + TITLE_GAP : GUTTER
  const collapsedRoom = barWidth - collapsedX - (right > 0 ? right + GAP : GUTTER)
  // Un texte long a deux largeurs (avant mise à l'échelle) : grand, celle de l'écran (et jamais plus que ce que la
  // barre saura loger) ; arrivé dans la barre, toute la place entre le retour et les actions.
  const titleLarge = Math.min(barWidth - 2 * GUTTER, collapsedRoom / COLLAPSED_SCALE)
  const titleDocked = collapsedRoom / COLLAPSED_SCALE
  const subtitleLarge = Math.min(barWidth - 2 * GUTTER, collapsedRoom / SUBTITLE_SCALE)
  const subtitleDocked = collapsedRoom / SUBTITLE_SCALE

  const progress = useDerivedValue(
    () => Math.max(interpolate(scrollY.value, [0, height], [0, 1], Extrapolation.CLAMP), collapsed?.value ?? 0),
    [height, collapsed],
  )
  const docked = useDerivedValue(() => progress.value >= 1)
  // À part des transformations : la largeur ne change qu'à l'arrivée dans la barre, jamais image par image.
  const titleWidthStyle = useAnimatedStyle(() => ({ maxWidth: docked.value ? titleDocked : titleLarge }), [titleDocked, titleLarge])
  const subtitleWidthStyle = useAnimatedStyle(() => ({ maxWidth: docked.value ? subtitleDocked : subtitleLarge }), [subtitleDocked, subtitleLarge])

  // Centres des deux lignes, au repos et repliées, comptés depuis le haut de la barre.
  const titleLine = TITLE_LINE * fontScale
  const subtitleLine = hasSubtitle ? SUBTITLE_LINE * fontScale : 0
  const padding = (height - titleLine - subtitleLine) / 2
  const collapsedBlock = titleLine * COLLAPSED_SCALE + subtitleLine * SUBTITLE_SCALE
  const collapsedTop = (TOP_BAR_HEIGHT - collapsedBlock) / 2
  const titleRise = TOP_BAR_HEIGHT + padding + titleLine / 2 - (collapsedTop + (titleLine * COLLAPSED_SCALE) / 2)
  const subtitleRise =
    TOP_BAR_HEIGHT + padding + titleLine + subtitleLine / 2 - (collapsedTop + titleLine * COLLAPSED_SCALE + (subtitleLine * SUBTITLE_SCALE) / 2)

  const titleStyle = useAnimatedStyle(() => {
    const y = scrollY.value
    const p = progress.value
    const x = easeOutQuad(p) * (collapsedX - GUTTER)
    const reach = easeOutQuad(FIT_AT) * (collapsedX - GUTTER)
    // La largeur du grand titre : en montée, c'est elle qui doit tenir à côté des actions.
    const width = Math.min(textWidth.value, titleLarge)
    const fit = right > 0 && width > 0 ? (barWidth - right - GAP - GUTTER - reach) / width : 1
    // Tiré vers le bas, le titre garde sa taille.
    const scale = p > 0 ? collapseScale(p, COLLAPSED_SCALE, fit, FIT_AT) : 1
    const follow = followsPull ? Math.max(0, -y) : 0
    return { transform: [{ translateX: x }, { translateY: follow - p * titleRise }, { scale }] }
  }, [barWidth, collapsedX, right, followsPull, titleRise, titleLarge])

  const subtitleStyle = useAnimatedStyle(() => {
    const p = progress.value
    const follow = followsPull ? Math.max(0, -scrollY.value) : 0
    return {
      transform: [{ translateX: easeOutQuad(p) * (collapsedX - GUTTER) }, { translateY: follow - p * subtitleRise }, { scale: 1 - p * (1 - SUBTITLE_SCALE) }],
    }
  }, [collapsedX, followsPull, subtitleRise])

  const brandStyle = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 0.5], [1, 0], Extrapolation.CLAMP) }))

  const onTitleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      textWidth.value = event.nativeEvent.layout.width
    },
    [textWidth],
  )

  return (
    <View style={{ paddingTop: top, zIndex: 1 }} onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)}>
      <View style={{ height: TOP_BAR_HEIGHT, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View
          onLayout={(event) => setLeftWidth(event.nativeEvent.layout.width)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: GAP, marginLeft: LEFT_EDGE }}
        >
          {leading}
        </View>
        {brand && (
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: GUTTER }, brandStyle]}>
            {brand}
          </Animated.View>
        )}
        <View
          onLayout={(event) => setRightWidth(event.nativeEvent.layout.width)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: GAP, marginRight: RIGHT_EDGE }}
        >
          {actions}
        </View>
      </View>
      <View
        pointerEvents="none"
        // Assez large pour le titre replié, plus long avant réduction que l'écran.
        style={{
          position: 'absolute',
          top: top + TOP_BAR_HEIGHT,
          left: GUTTER,
          width: Math.max(barWidth - GUTTER, titleDocked),
          height,
          paddingTop: padding,
          alignItems: 'flex-start',
        }}
      >
        <Animated.View
          onLayout={onTitleLayout}
          style={[{ height: titleLine, flexDirection: 'row', alignItems: 'center', gap: GAP, transformOrigin: 'left center' }, titleWidthStyle, titleStyle]}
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
                color: colors.muted,
                fontFamily: fontFace('Geist', '400'),
                fontSize: SUBTITLE_SIZE,
                lineHeight: SUBTITLE_LINE,
                includeFontPadding: false,
                transformOrigin: 'left center',
              },
              subtitleWidthStyle,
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
