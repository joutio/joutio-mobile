import { useEffect, useRef, useState } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  Easing,
  ReduceMotion,
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { CaretLeftIcon, CaretRightIcon } from '../icons'
import { useReducedMotion } from '../motion'
import { alpha } from '../theme/color'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { PressableScale, slopFor } from './pressable-scale'
import { CountBadge } from './icon-button'
import { Text } from './text'
import { useT } from '@/lib/i18n'

/** Largeur de référence du centre de la pastille, étiré ensuite par `scaleX`. */
const PILL_BASE_WIDTH = 100
const LABEL_PADDING = 6
/** Un onglet d'une barre défilante fait au moins la part d'un onglet d'une barre de trois (celle de l'Accueil). */
const SHARES = 3
/** Largeur du repère des onglets cachés. */
const MORE_WIDTH = 44
const MORE_CHIP = 24
/** Amplitude du va-et-vient du chevron. */
const NUDGE = 3

/** Répartition `minmax(max-content, 1fr)` du lab : les libellés plus larges que leur part la prennent, les autres
 * se partagent le reste. Au-delà du rail, chacun sa largeur naturelle. */
function sharedWidths(naturals: readonly number[], available: number): number[] {
  const fixed = new Set<number>()
  for (;;) {
    const rest = naturals.reduce((left, natural, index) => (fixed.has(index) ? left - natural : left), available)
    const share = Math.max(0, rest / Math.max(1, naturals.length - fixed.size))
    const wider = naturals.findIndex((natural, index) => !fixed.has(index) && natural > share)
    if (wider < 0) return naturals.map((natural, index) => (fixed.has(index) ? natural : share))
    fixed.add(wider)
  }
}

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  /** Ce qui attend dans cet onglet, en pastille après le libellé (`9+`) ; absente à 0. */
  badge?: number
}

export interface SegmentedProps<T extends string> {
  options: readonly SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  label: string
  /** Autorise le débordement horizontal ; les onglets remplissent toujours au moins leur part du rail. */
  scrollable?: boolean
  /** La barre change de page (onglets) : rôles `tablist` et `tab`. Sans, c'est un choix exclusif (radio). */
  tabs?: boolean
  /**
   * Position fractionnaire du pager (`indexDecimal` de collapsible-tab) : l'indicateur suit le balayage au doigt.
   * Absente, il glisse en ressort vers l'option choisie.
   */
  position?: SharedValue<number>
  style?: StyleProp<ViewStyle>
}

/** Choix exclusif et barre d'onglets (`Segmented` du lab) : une seule pastille, qui glisse ou suit le pager. */
export function Segmented<T extends string>({ options, value, onChange, label, scrollable = false, tabs = false, position, style }: SegmentedProps<T>) {
  const t = useT()
  const { colors, radius } = useTheme()
  const reduced = useReducedMotion()
  const scroller = useAnimatedRef<Animated.ScrollView>()
  const [width, setWidth] = useState(0)
  const viewport = useSharedValue(0)
  const content = useSharedValue(0)
  const offset = useSharedValue(0)
  const onScroll = useAnimatedScrollHandler((event) => {
    offset.value = event.contentOffset.x
  })
  // Onglets cachés de chaque côté : un repère les annonce.
  const moreBefore = useDerivedValue(() => offset.value > 1)
  const moreAfter = useDerivedValue(() => content.value - viewport.value - offset.value > 1)
  // Largeur naturelle de chaque libellé, pour répartir un rail défilant.
  const [labels, setLabels] = useState<{ text: string; widths: number[] }>({ text: '', widths: [] })
  const text = options.map((option) => option.label).join('\n')
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  )

  // Positions mesurées : tenues côté JS (une écriture de shared value n'est pas relisible tout de suite),
  // puis publiées d'un bloc pour l'indicateur, sur le thread UI.
  const measured = useRef<{ x: number; width: number }[]>([])
  const frames = useSharedValue<{ x: number; width: number }[]>([])
  const spring = useSharedValue(selectedIndex)
  const ready = useSharedValue(0)

  useEffect(() => {
    spring.value = reduced ? selectedIndex : withSpring(selectedIndex, { mass: 1, stiffness: 420, damping: 34, reduceMotion: ReduceMotion.Never })
  }, [selectedIndex, reduced, spring])

  // Sans pager : garde l'option active centrée une fois choisie, sans animation en mouvement réduit.
  useEffect(() => {
    const frame = measured.current[selectedIndex]
    if (!scrollable || position || !frame || width === 0) return
    scroller.current?.scrollTo({ x: Math.max(0, frame.x - (width - frame.width) / 2), animated: !reduced })
  }, [scrollable, position, selectedIndex, width, reduced, scroller])

  // Indicateur courant (position et largeur), interpolé entre deux options pendant le balayage.
  const current = useDerivedValue(() => {
    const list = frames.value
    const p = Math.min(Math.max(position ? position.value : spring.value, 0), Math.max(list.length - 1, 0))
    const from = list[Math.floor(p)]
    const to = list[Math.ceil(p)] ?? from
    if (!from || !to) return null
    const t = p - Math.floor(p)
    return { x: from.x + (to.x - from.x) * t, width: from.width + (to.width - from.width) * t }
  })

  // Avec un pager, la barre défile **avec le doigt** pour garder l'indicateur centré, et s'aimante avec lui.
  useAnimatedReaction(
    () => (scrollable && position && current.value && viewport.value > 0 ? current.value.x - (viewport.value - current.value.width) / 2 : null),
    (x) => {
      if (x !== null) scrollTo(scroller, Math.min(Math.max(0, x), Math.max(0, content.value - viewport.value)), 0, false)
    },
  )
  // Uniquement `transform` et `opacity` : animer `width` relancerait la mise en page à chaque frame du balayage.
  // La pastille est faite de deux bouts arrondis fixes et d'un centre étiré (`scaleX`), sans déformer les coins.
  const r = radius.sm
  const visible = useAnimatedStyle(() => ({ opacity: current.value ? ready.value : 0 }))
  const leftCap = useAnimatedStyle(() => ({ transform: [{ translateX: current.value?.x ?? 0 }] }))
  const rightCap = useAnimatedStyle(() => ({ transform: [{ translateX: current.value ? current.value.x + current.value.width - r : 0 }] }))
  const middle = useAnimatedStyle(() => {
    const frame = current.value
    if (!frame) return { transform: [{ translateX: 0 }, { scaleX: 0 }] }
    // Recouvre les bouts d'un demi-point pour éviter une couture visible.
    return { transform: [{ translateX: frame.x + r - 0.5 }, { scaleX: Math.max(frame.width - 2 * r + 1, 0) / PILL_BASE_WIDTH }] }
  })

  const tabMinWidth = Math.max(0, (width - tokens.space[2] * 2 - 2 * (SHARES - 1)) / SHARES)
  // Parts égales ; un libellé plus long que sa part garde sa largeur, et la barre ne défile que si tout ne tient pas.
  // Rien d'imposé avant que tous les libellés soient mesurés, à leur largeur libre.
  const measuredAll = labels.text === text && options.every((_, index) => labels.widths[index])
  const widths =
    scrollable && width > 0 && measuredAll
      ? sharedWidths(
          options.map((_, index) => Math.max(tabMinWidth, labels.widths[index]! + 2 * LABEL_PADDING)),
          width - tokens.space[2] * 2 - 2 * (options.length - 1),
        )
      : undefined

  const items = options.map((option, index) => {
    const selected = index === selectedIndex
    const name = (
      <Text variant="callout" weight={selected ? '600' : undefined} color={selected ? 'text' : 'muted'} numberOfLines={1}>
        {option.label}
      </Text>
    )
    const label = option.badge ? (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] }}>
        {name}
        <CountBadge count={option.badge} />
      </View>
    ) : (
      name
    )
    return (
      <PressableScale
        key={option.value}
        accessibilityRole={tabs ? 'tab' : 'radio'}
        accessibilityLabel={option.badge ? t('ds.navNew', { label: option.label, count: option.badge > 9 ? t('ds.moreThan9') : option.badge }) : option.label}
        accessibilityState={tabs ? { selected } : { checked: selected }}
        accessibilityHint={tabs ? t('common.countOf', { index: index + 1, total: options.length }) : undefined}
        pressedScale={1}
        hitSlop={slopFor(36)}
        haptic="selection"
        onPress={() => onChange(option.value)}
        onLayout={(event) => {
          const { x, width: itemWidth } = event.nativeEvent.layout
          measured.current[index] = { x, width: itemWidth }
          if (measured.current.filter(Boolean).length < options.length) return
          frames.value = [...measured.current]
          ready.value = 1
        }}
        style={({ pressed }) => ({
          height: 36,
          flexGrow: 1,
          flexShrink: 0,
          flexBasis: scrollable ? (widths?.[index] ?? 'auto') : 0,
          minWidth: scrollable ? tabMinWidth : undefined,
          paddingHorizontal: LABEL_PADDING,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.6 : 1,
        })}
      >
        {scrollable ? (
          <>
            {/* Toujours en gras et invisible : la place du libellé choisi est réservée, rien ne bouge à la sélection. */}
            <Text
              variant="callout"
              weight="600"
              numberOfLines={1}
              style={{ opacity: 0 }}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              onLayout={(event) => {
                const measuredWidth = Math.ceil(event.nativeEvent.layout.width)
                setLabels((current) => {
                  const list = current.text === text ? current.widths : []
                  if ((list[index] ?? 0) >= measuredWidth) return current
                  const next = [...list]
                  next[index] = measuredWidth
                  return { text, widths: next }
                })
              }}
            >
              {option.label}
            </Text>
            <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>{label}</View>
          </>
        ) : (
          label
        )}
      </PressableScale>
    )
  })

  // L'indicateur est dans le même repère que les options (padding du rail compris).
  const rail: ViewStyle = { flexDirection: 'row', gap: 2, padding: tokens.space[2], ...(scrollable ? { flexGrow: 1, minWidth: width } : {}) }
  const piece: ViewStyle = { position: 'absolute', left: 0, top: 0, height: 36, backgroundColor: colors.surface }
  const pill = (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: tokens.space[2], height: 36 }, visible]}>
      <Animated.View style={[piece, { width: PILL_BASE_WIDTH, transformOrigin: 'left' }, middle]} />
      <Animated.View style={[piece, { width: r, borderTopLeftRadius: r, borderBottomLeftRadius: r }, leftCap]} />
      <Animated.View style={[piece, { width: r, borderTopRightRadius: r, borderBottomRightRadius: r }, rightCap]} />
    </Animated.View>
  )
  return (
    <View
      accessibilityRole={tabs ? 'tablist' : 'radiogroup'}
      accessibilityLabel={label}
      onLayout={(event) => {
        setWidth(event.nativeEvent.layout.width)
        viewport.value = event.nativeEvent.layout.width
      }}
      style={[{ height: 36 + tokens.space[2] * 2, alignSelf: 'stretch', borderRadius: radius.md, backgroundColor: colors.raised, overflow: 'hidden' }, style]}
    >
      {scrollable ? (
        <Animated.ScrollView
          ref={scroller}
          horizontal
          // iOS : seul le défilement principal de l'écran répond au toucher de la barre d'état.
          scrollsToTop={false}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={rail}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onContentSizeChange={(contentWidth) => (content.value = contentWidth)}
        >
          {pill}
          {items}
        </Animated.ScrollView>
      ) : (
        <View style={rail}>
          {pill}
          {items}
        </View>
      )}
      {scrollable && (
        <>
          <MoreTabs side="left" shown={moreBefore} />
          <MoreTabs side="right" shown={moreAfter} />
        </>
      )}
    </View>
  )
}

/** Fondu et chevron au bord du rail : d'autres onglets attendent de ce côté. Décoratif, le toucher passe dessous. */
function MoreTabs({ side, shown }: { side: 'left' | 'right'; shown: SharedValue<boolean> }) {
  const { colors } = useTheme()
  const Caret = side === 'left' ? CaretLeftIcon : CaretRightIcon
  const away = side === 'left' ? -NUDGE : NUDGE
  // À l'apparition, le chevron montre le sens quelques fois puis se tient tranquille.
  const nudge = useSharedValue(0)
  useAnimatedReaction(
    () => shown.value,
    (visible, before) => {
      if (visible && !before) nudge.value = withRepeat(withSequence(withTiming(away, { duration: 320 }), withTiming(0, { duration: 420 })), 3)
    },
  )
  // Entrée en ressort (la pastille grandit en venant du bord), sortie plus brève et sans rebond.
  const presence = useDerivedValue(() =>
    shown.value ? withSpring(1, { mass: 0.6, stiffness: 320, damping: 18 }) : withTiming(0, { duration: 130, easing: Easing.in(Easing.quad) }),
  )
  const fade = useAnimatedStyle(() => ({ opacity: Math.min(Math.max(presence.value, 0), 1) }))
  const chip = useAnimatedStyle(() => ({
    transform: [{ translateX: (1 - presence.value) * away * 3 + nudge.value }, { scale: 0.5 + 0.5 * presence.value }],
  }))
  return (
    <Animated.View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[
        {
          position: 'absolute',
          top: 0,
          bottom: 0,
          [side]: 0,
          width: MORE_WIDTH,
          justifyContent: 'center',
          alignItems: side === 'left' ? 'flex-start' : 'flex-end',
          paddingHorizontal: tokens.space[2],
          experimental_backgroundImage: `linear-gradient(to ${side}, ${alpha(colors.raised, 0)}, ${colors.raised} 65%)`,
        },
        fade,
      ]}
    >
      <Animated.View style={chip}>
        <View
          style={{
            width: MORE_CHIP,
            height: MORE_CHIP,
            borderRadius: MORE_CHIP / 2,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: alpha(colors.surface, 0.6),
          }}
        >
          <Caret size={12} weight="bold" color={colors.muted} />
        </View>
      </Animated.View>
    </Animated.View>
  )
}
