import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { useWindowDimensions, View, type LayoutChangeEvent, type TextInputInstance } from 'react-native'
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
import { MagnifyingGlassIcon } from '../icons'
import { BarBackButton, BarButton } from '../atoms/bar-button'
import { useSearchOpening } from '../lib/search-opening'
import { SearchBar, type SearchFilter } from '../molecules/search-bar'
import { useTheme } from '../theme/theme-provider'
import { fontFace } from '../theme/fonts'
import { tokens } from '../tokens.generated'
import { collapseScale, collapseWidth, easeOutQuad } from '../lib/hero-transform'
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
const LEFT_EDGE = tokens.space[4]
const RIGHT_EDGE = tokens.space[4]
const GAP = tokens.space[3]
/** Écart entre l'action de gauche (retour) et le titre replié. */
const TITLE_GAP = tokens.space[4]

/** Côté d'un `BarButton`. */
const BUTTON = 44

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

/** Recherche de l'écran : une loupe, première des actions, qui s'étend sur toute la barre. */
export interface HeaderSearch {
  value: string
  onChange: (value: string) => void
  placeholder: string
  /** Nom accessible de la loupe et du champ. */
  label: string
  /** « Trier et filtrer », à droite du champ ouvert seulement. */
  filter?: SearchFilter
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
  /** `BarButton` à droite de la barre, trois au plus avec la loupe : le titre replié tient à côté d'eux. */
  actions?: ReactNode
  search?: HeaderSearch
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
 * qui lui réserve sa place (`LargeTitleSpacer`) ; elle ne prend aucun toucher. Tout est calculé sur le thread UI, en
 * transformations seules.
 */
export function MorphingHeader({ title, subtitle, badge, scrollY, back, onBack, actions, search, brand, followsPull = true, collapsed }: MorphingHeaderProps) {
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
  const input = useRef<TextInputInstance>(null)
  const opening = useSearchOpening(search, input)
  const textWidth = useSharedValue(0)
  const subtitleWidth = useSharedValue(0)

  const leading = back === undefined ? null : <BarBackButton label={t('ds.backTo', { back })} onPress={onBack} />
  const left = leading ? LEFT_EDGE + leftWidth : 0
  const right = actions || search ? RIGHT_EDGE + rightWidth : 0
  const collapsedX = left > 0 ? left + TITLE_GAP : GUTTER
  const collapsedRoom = barWidth - collapsedX - (right > 0 ? right + GAP : GUTTER)
  // Deux places pour un texte long : grand, toute la largeur de l'écran ; dans la barre, celle entre le retour et les
  // actions. Il passe de l'une à l'autre au fil du repli (`collapseWidth`).
  const largeRoom = barWidth - 2 * GUTTER
  const titleDocked = collapsedRoom / COLLAPSED_SCALE

  const progress = useDerivedValue(
    () => Math.max(interpolate(scrollY.value, [0, height], [0, 1], Extrapolation.CLAMP), collapsed?.value ?? 0),
    [height, collapsed],
  )
  const titleScale = useDerivedValue(() => {
    const p = progress.value
    // Tiré vers le bas, le titre garde sa taille.
    if (p <= 0) return 1
    const reach = easeOutQuad(FIT_AT) * (collapsedX - GUTTER)
    // Ce que la barre montrera du titre : en montée, c'est cette largeur qui doit tenir à côté des actions.
    const width = Math.min(textWidth.value, largeRoom, titleDocked)
    const fit = right > 0 && width > 0 ? (barWidth - right - GAP - GUTTER - reach) / width : 1
    return collapseScale(p, COLLAPSED_SCALE, fit, FIT_AT)
  }, [barWidth, collapsedX, right, largeRoom, titleDocked])
  // À part des transformations : la largeur change par pas, et seulement pour un texte trop long.
  const titleWidthStyle = useAnimatedStyle(
    () => ({ maxWidth: collapseWidth(titleScale.value, COLLAPSED_SCALE, largeRoom, collapsedRoom, textWidth.value) }),
    [largeRoom, collapsedRoom],
  )
  const subtitleWidthStyle = useAnimatedStyle(
    () => ({ maxWidth: collapseWidth(1 - progress.value * (1 - SUBTITLE_SCALE), SUBTITLE_SCALE, largeRoom, collapsedRoom, subtitleWidth.value) }),
    [largeRoom, collapsedRoom],
  )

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
    const follow = followsPull ? Math.max(0, -y) : 0
    return { transform: [{ translateX: x }, { translateY: follow - p * titleRise }, { scale: titleScale.value }] }
  }, [collapsedX, followsPull, titleRise])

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
  const onSubtitleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      subtitleWidth.value = event.nativeEvent.layout.width
    },
    [subtitleWidth],
  )

  return (
    <View style={{ paddingTop: top, backgroundColor: colors.bg, zIndex: 1 }} onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)}>
      <View
        accessibilityElementsHidden={opening.searching}
        importantForAccessibility={opening.searching ? 'no-hide-descendants' : 'auto'}
        style={{ height: TOP_BAR_HEIGHT, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
      >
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
          {search && <BarButton icon={MagnifyingGlassIcon} label={search.label} onPress={opening.open} />}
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
            onLayout={onSubtitleLayout}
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
      {search && (
        <SearchBar
          open={opening.searching}
          value={search.value}
          onChange={search.onChange}
          onClose={opening.close}
          onFocus={opening.onFocus}
          onBlur={opening.onBlur}
          onSubmit={opening.hideKeyboard}
          filter={
            search.filter && {
              ...search.filter,
              onPress: () => {
                opening.hideKeyboard()
                search.filter?.onPress()
              },
            }
          }
          placeholder={search.placeholder}
          label={search.label}
          inputRef={input}
          loupeEnd={RIGHT_EDGE + Math.max(0, rightWidth - BUTTON)}
        />
      )}
    </View>
  )
}
