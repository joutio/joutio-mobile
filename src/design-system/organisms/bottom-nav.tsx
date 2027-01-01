import type { BottomTabBarProps } from 'expo-router/js-tabs'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'
import type { Icon } from '../icons'
import { CountBadge } from '../atoms/count-badge'
import { PressableScale } from '../atoms/pressable-scale'
import { Text } from '../atoms/text'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { GlassBackground } from '../atoms/glass'
import { useT } from '@/lib/i18n'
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
  /** En jaune quand il se passe quelque chose, en gris sinon. Il se touche dans les deux cas. */
  live: boolean
  /** Lu à la place du libellé par un lecteur d'écran (« Jouer, quelqu'un cherche un adversaire »). */
  description: string
  onPress: () => void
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

/** L'éclair, dans l'encoche. Sa cible couvre le disque entier, qui dépasse des onglets. */
function CenterAction({ label, icon: IconComponent, live, description, onPress }: BottomNavAction) {
  const { colors, radius } = useTheme()
  const ring = DISC + 2 * DISC_RING
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={description}
      pressedScale={0.94}
      haptic="selection"
      onPress={onPress}
      style={{ flex: 1, height: BOTTOM_NAV_HEIGHT + BOTTOM_NAV_RISE, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 18 }}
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
        <View
          style={{
            width: DISC,
            height: DISC,
            borderRadius: radius.full,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: live ? colors.accent : colors.raised,
          }}
        >
          <IconComponent size={28} weight="fill" color={live ? colors.onAccent : colors.muted} />
        </View>
      </View>
      <Text variant="caption" weight={live ? '600' : undefined} color={live ? 'text' : 'muted'} numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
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
}: BottomTabBarProps & {
  icons: Record<string, Icon>
  action: BottomNavAction
  /** Signalements par onglet, pour le staff. */ reports?: Partial<Record<string, number>>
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
      onChange={(key) => {
        const route = state.routes.find((candidate) => candidate.key === key)
        if (!route) return
        const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true })
        if (key !== active && !event.defaultPrevented) navigateToTab(route.key)
      }}
    />
  )
}
