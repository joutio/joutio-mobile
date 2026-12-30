import type { BottomTabBarProps } from 'expo-router/js-tabs'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { Icon } from '../icons'
import { CountBadge } from '../atoms/count-badge'
import { PressableScale } from '../atoms/pressable-scale'
import { Text } from '../atoms/text'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { GlassBackground } from '../atoms/glass'
import { useT } from '@/lib/i18n'
import { BOTTOM_NAV_HEIGHT } from '../lib/tab-bar-inset'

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

export interface BottomNavProps<K extends string> {
  items: readonly BottomNavItem<K>[]
  active: K
  onChange?: (key: K) => void
  style?: StyleProp<ViewStyle>
}

/** Navigation principale : 5 onglets, fond glass, filet haut. */
export function BottomNav<K extends string>({ items, active, onChange, style }: BottomNavProps<K>) {
  const t = useT()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={t('ds.mainNav')}
      style={[
        { flexDirection: 'row', paddingHorizontal: tokens.space[3], paddingBottom: insets.bottom, borderTopWidth: 1, borderTopColor: colors.border },
        style,
      ]}
    >
      <GlassBackground />
      {items.map(({ key, label, icon: IconComponent, badge = 0, reports = 0 }) => {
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
      })}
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
}: BottomTabBarProps & { icons: Record<string, Icon>; /** Signalements par onglet, pour le staff. */ reports?: Partial<Record<string, number>> }) {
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
      onChange={(key) => {
        const route = state.routes.find((candidate) => candidate.key === key)
        if (!route) return
        const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true })
        if (key !== active && !event.defaultPrevented) navigateToTab(route.key)
      }}
    />
  )
}
