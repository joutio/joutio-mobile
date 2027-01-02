import type { BottomTabBarProps } from 'expo-router/js-tabs'
import { useEffect } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path } from 'react-native-svg'
import type { Icon } from '../icons'
import { CountBadge } from '../atoms/count-badge'
import { PressableScale } from '../atoms/pressable-scale'
import { Text } from '../atoms/text'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { GlassBackground } from '../atoms/glass'
import { useT } from '@/lib/i18n'
import { useReducedMotion } from '../motion'
import { useHold, type HoldSlide } from '../lib/use-hold'
import { BOTTOM_NAV_HEIGHT, BOTTOM_NAV_OVERLAP, BOTTOM_NAV_RISE } from '../lib/tab-bar-inset'

/** Même géométrie sur iOS et Android, celle du lab (`navigation.md` § BottomNav) ; seule la zone sûre basse diffère. */
/** La pastille du lab est à 14 px du haut avec un anneau **extérieur** de 2 px ; ici la bordure est intérieure. */
const BADGE_TOP = 12

export interface BottomNavItem<K extends string> {
  key: K
  label: string
  icon: Icon
  badge?: number
  /** Signalements à traiter, en rouge : staff seulement. Remplace `badge`. */
  reports?: number
}

/** Bouton rond posé dans une encoche, au milieu des onglets : une action, jamais un onglet actif. */
export interface BottomNavAction {
  label: string
  icon: Icon
  /** Le joueur a demandé à être prévenu : l'éclair clignote, du jaune au gris. Gris sinon. */
  ready?: boolean
  /** Joueurs qui attendent un adversaire, en pastille ; absente à 0. */
  count?: number
  /** Lu à la place du libellé par un lecteur d'écran (« Jouer, 3 joueurs attendent »). */
  description: string
  onPress: () => void
  /** Appui long ; ce qu'il fait doit aussi se trouver sur l'écran que l'appui court ouvre. */
  hold?: HoldSlide
}

export interface BottomNavProps<K extends string> {
  items: readonly BottomNavItem<K>[]
  active: K
  /** Au milieu des onglets, qui sont en nombre pair. */
  action: BottomNavAction
  onChange?: (key: K) => void
  style?: StyleProp<ViewStyle>
}

/** Encoche de 39 pt de rayon autour d'un bouton de 28 pt et de sa bordure de 5 pt, aux épaules arrondies à 10 pt. */
const NOTCH = 'M0 .5H8.43A10 10 0 0 1 18.34 9.17A39 39 0 0 0 95.66 9.17A10 10 0 0 1 105.57 .5H114'
const NOTCH_WIDTH = 114

/** L'éclair, et sa bordure de la couleur de la barre : elle le détache de la page qui défile dessous. */
const DISC = 56
const DISC_RING = 5

/** Fond de la barre, creusé au milieu : rien dans l'encoche, la page s'y voit (`BOTTOM_NAV_OVERLAP`). */
function NotchedBackground() {
  const { colors } = useTheme()
  const side = (
    <View style={{ flex: 1, borderTopWidth: 1, borderTopColor: colors.border }}>
      <GlassBackground />
    </View>
  )
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: BOTTOM_NAV_RISE, left: 0, right: 0, bottom: 0, flexDirection: 'row' }}>
      {side}
      <View style={{ width: NOTCH_WIDTH, marginHorizontal: -1 }}>
        <Svg width={NOTCH_WIDTH} height={BOTTOM_NAV_HEIGHT} viewBox={`0 0 ${NOTCH_WIDTH} ${BOTTOM_NAV_HEIGHT}`}>
          <Path d={`${NOTCH}V${BOTTOM_NAV_HEIGHT}H0Z`} fill={colors.bg} />
          <Path d={`${NOTCH}V${BOTTOM_NAV_HEIGHT}H0Z`} fill={colors.glass} />
          <Path d={NOTCH} fill="none" stroke={colors.border} />
        </Svg>
        <View style={{ flex: 1, marginTop: -1 }}>
          <GlassBackground />
        </View>
      </View>
      {side}
    </View>
  )
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle)
const HOLD_RADIUS = DISC / 2 + DISC_RING / 2
const HOLD_LENGTH = 2 * Math.PI * HOLD_RADIUS

/** Allumé, l'éclair tient un instant chaque couleur, et passe de l'une à l'autre (`jo-ready` du lab). */
const BLINK_HOLD_MS = 240
const BLINK_MS = 560

/** L'éclair jaune, par-dessus le gris : il s'efface et revient. Fixe sous mouvement réduit. */
function ReadyBolt({ icon: IconComponent }: Pick<BottomNavAction, 'icon'>) {
  const { colors, radius } = useTheme()
  const reduced = useReducedMotion()
  const opacity = useSharedValue(1)
  useEffect(() => {
    opacity.value = 1
    if (reduced) return
    const fade = (to: number) =>
      withDelay(BLINK_HOLD_MS, withTiming(to, { duration: BLINK_MS, easing: Easing.inOut(Easing.ease), reduceMotion: ReduceMotion.Never }))
    opacity.value = withRepeat(withSequence(fade(0), fade(1)), -1)
  }, [opacity, reduced])
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }))
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', borderRadius: radius.full, backgroundColor: colors.accent }, style]}
    >
      <IconComponent size={28} weight="fill" color={colors.onAccent} />
    </Animated.View>
  )
}

/** L'éclair, dans l'encoche ; un appui long remplit sa bordure. Sa cible couvre le disque entier, qui dépasse des onglets. */
function CenterAction({ label, icon: IconComponent, ready = false, count = 0, description, onPress, hold }: BottomNavAction) {
  const { colors, radius } = useTheme()
  const ring = DISC + 2 * DISC_RING
  const { progress, gesture, handlers } = useHold({ onPress, hold })
  // L'appui allé au bout, la bordure se vide : le doigt choisit.
  const arc = useAnimatedProps(() => ({ strokeDashoffset: HOLD_LENGTH * (progress.value >= 1 ? 1 : 1 - progress.value) }))
  const button = (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={description}
      pressedScale={0.94}
      {...handlers}
      style={{ height: BOTTOM_NAV_HEIGHT + BOTTOM_NAV_RISE, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 18 }}
    >
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: '50%',
          marginLeft: -ring / 2,
          width: ring,
          height: ring,
          borderRadius: radius.full,
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <GlassBackground />
        {hold && (
          <Svg width={ring} height={ring} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
            <AnimatedCircle
              cx={ring / 2}
              cy={ring / 2}
              r={HOLD_RADIUS}
              fill="none"
              stroke={colors.accent}
              strokeWidth={DISC_RING}
              strokeDasharray={HOLD_LENGTH}
              animatedProps={arc}
            />
          </Svg>
        )}
        <View
          style={{
            width: DISC,
            height: DISC,
            borderRadius: radius.full,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.raised,
          }}
        >
          <IconComponent size={28} weight="fill" color={colors.muted} />
          {ready && <ReadyBolt icon={IconComponent} />}
        </View>
      </View>
      <CountBadge count={count} outlined style={{ position: 'absolute', top: -1, left: '50%', marginLeft: 10 }} />
      <Text variant="caption" weight={ready ? '600' : undefined} color={ready ? 'text' : 'muted'} numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  )
  return (
    <GestureDetector gesture={gesture}>
      <View collapsable={false} style={{ flex: 1 }}>
        {button}
      </View>
    </GestureDetector>
  )
}

/** Navigation principale : les onglets, et l'éclair au milieu, dans une encoche. */
export function BottomNav<K extends string>({ items, active, action, onChange, style }: BottomNavProps<K>) {
  const t = useT()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const tab = ({ key, label, icon: IconComponent, badge = 0, reports = 0 }: BottomNavItem<K>) => {
    const isActive = key === active
    const color = isActive ? colors.accentInk : colors.muted
    const count = reports || badge
    return (
      <PressableScale
        key={key}
        accessibilityRole="tab"
        accessibilityLabel={
          reports > 0
            ? `${label}, ${t('ds.toHandle', { count: reports })}`
            : count
              ? t('ds.navNew', { label, count: count > 9 ? t('ds.moreThan9') : count })
              : label
        }
        accessibilityState={{ selected: isActive }}
        pressedScale={0.94}
        haptic="selection"
        onPress={() => onChange?.(key)}
        style={{ flex: 1, height: BOTTOM_NAV_HEIGHT, alignItems: 'center', justifyContent: 'center', gap: tokens.space[2] }}
      >
        <IconComponent size={24} weight={isActive ? 'fill' : 'regular'} color={color} />
        <Text variant="caption" weight={isActive ? '600' : undefined} color={color} numberOfLines={1}>
          {label}
        </Text>
        {count > 0 && (
          <CountBadge
            count={count}
            tone={reports > 0 ? 'wrong' : 'accent'}
            outlined
            style={{ position: 'absolute', top: BADGE_TOP, left: '50%', marginLeft: 2 }}
          />
        )}
      </PressableScale>
    )
  }
  const middle = items.length / 2
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={t('ds.mainNav')}
      // Dans l'encoche et autour de l'éclair, le toucher va à la page.
      pointerEvents="box-none"
      style={[
        {
          flexDirection: 'row',
          alignItems: 'flex-end',
          marginTop: -(BOTTOM_NAV_RISE + BOTTOM_NAV_OVERLAP),
          paddingHorizontal: tokens.space[3],
          paddingBottom: insets.bottom,
        },
        style,
      ]}
    >
      <NotchedBackground />
      {items.slice(0, middle).map(tab)}
      <CenterAction {...action} />
      {items.slice(middle).map(tab)}
    </View>
  )
}

/**
 * `tabBar` des `Tabs` d'expo-router. Titre et badge viennent des options de chaque écran, l'icône de `icons`
 * (clé : nom de route). Toucher l'onglet actif émet `tabPress`, ce qui
 * remonte la liste en haut (`useScrollToTop`).
 */
export function JoTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  icons,
  reports,
  action,
  hidden = false,
}: BottomTabBarProps & {
  icons: Record<string, Icon>
  action: BottomNavAction
  /** Un écran de la pile prend sa place (recherche) ; elle reste montée. */
  hidden?: boolean
  /** Signalements par onglet, pour le staff. */
  reports?: Partial<Record<string, number>>
}) {
  const items = state.routes.map((route) => {
    const options = descriptors[route.key]?.options
    const icon = icons[route.name]
    if (!icon) throw new Error(`JoTabBar : icône manquante pour l'onglet « ${route.name} ».`)
    return {
      key: route.key,
      label: options?.title ?? route.name,
      icon,
      badge: typeof options?.tabBarBadge === 'number' ? options.tabBarBadge : undefined,
      reports: reports?.[route.name],
    }
  })
  const active = state.routes[state.index]?.key ?? ''
  return (
    <BottomNav
      items={items}
      active={active}
      action={action}
      style={hidden && { display: 'none' }}
      onChange={(key) => {
        const route = state.routes.find((candidate) => candidate.key === key)
        if (!route) return
        const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true })
        if (key !== active && !event.defaultPrevented) navigateToTab(route.key)
      }}
    />
  )
}
