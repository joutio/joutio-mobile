import type { ReactNode } from 'react'
import { View, type AccessibilityRole, type StyleProp, type ViewStyle } from 'react-native'
import { CaretRightIcon, CheckCircleIcon, CircleIcon, RadioButtonIcon, type Icon } from '../icons'
import { HAIRLINE } from '../theme/hairline'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { CountBadge } from '../atoms/count-badge'
import { PressableScale } from '../atoms/pressable-scale'
import { Spinner } from '../atoms/spinner'
import { Switch } from '../atoms/switch'
import { Text } from '../atoms/text'
import { useT } from '@/lib/i18n'

export type ListRowControl = 'chevron' | 'toggle' | 'check' | 'radio' | 'value' | 'none'

export interface ListRowProps {
  label: string
  sub?: string
  icon?: Icon
  /** Visuel à gauche à la place de l'icône, par exemple un drapeau. */
  leading?: ReactNode
  control?: ListRowControl
  value?: string
  /** Libellé et aide sur une ligne, coupés par une ellipse : noms de fichiers. */
  truncate?: boolean
  /** Traitements en attente, avec `chevron` : pastille `accent` (`9+` au-delà de 9), comme `TopicRow`. Absente à 0. */
  badge?: number
  /** Signalements à traiter, avec `chevron` : la même pastille en rouge, comme `PlayerRow` et `TopicTile`. Staff seulement. */
  reports?: number
  on?: boolean
  destructive?: boolean
  strong?: boolean
  /** Dernière ligne de la liste : sans filet. */
  last?: boolean
  disabled?: boolean
  /** Action de la ligne en cours : spinner à droite (avec `toggle`, dans l'interrupteur), ligne désactivée. */
  loading?: boolean
  /** Pour `chevron`, `value` et `none`. */
  onPress?: () => void
  /** Requis avec `toggle`, `check` et `radio` : toute la ligne pilote l'état. */
  onToggle?: (on: boolean) => void
  /** Force l'état pressé (catalogue). */
  forcePressed?: boolean
  style?: StyleProp<ViewStyle>
}

const STATE_ROLES: Partial<Record<ListRowControl, AccessibilityRole>> = { toggle: 'switch', check: 'checkbox', radio: 'radio' }

/** Place d'une valeur trop longue : elle se tronque, le libellé reste lisible. */
const VALUE_MAX = '75%'

/** Ligne de réglages ou de navigation : toute la ligne est la cible. */
export function ListRow({
  label,
  sub,
  icon: IconComponent,
  leading,
  control = 'chevron',
  value,
  truncate = false,
  badge,
  reports,
  on = false,
  destructive = false,
  strong = false,
  last = false,
  disabled = false,
  loading = false,
  onPress,
  onToggle,
  forcePressed,
  style,
}: ListRowProps) {
  const t = useT()
  const { colors } = useTheme()
  const stateRole = STATE_ROLES[control]
  const SelectIcon = control === 'radio' ? (on ? RadioButtonIcon : CircleIcon) : on ? CheckCircleIcon : CircleIcon
  // Le libellé se lit en entier. L'aide aussi pour un choix (case, radio) et une ligne d'information ; ailleurs elle est tronquée.
  const subLines = !truncate && (control === 'check' || control === 'radio' || control === 'none') ? undefined : 1
  const textColor = destructive ? colors.wrong : colors.text
  // Sans action ni état : ligne d'information, lue comme du texte.
  const interactive = Boolean(stateRole || onPress)

  return (
    <PressableScale
      accessibilityRole={interactive ? (stateRole ?? (control === 'chevron' ? 'link' : 'button')) : 'text'}
      accessibilityLabel={[label, sub, value, badge ? t('ds.toHandle', { count: badge }) : undefined, reports ? t('ds.toHandle', { count: reports }) : undefined].filter(Boolean).join(', ')}
      accessibilityState={{ ...(stateRole && { checked: on }), disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading || !interactive}
      pressedScale={1}
      ripple
      haptic={stateRole ? 'selection' : undefined}
      forcePressed={forcePressed}
      onPress={stateRole ? () => onToggle?.(control === 'radio' ? true : !on) : onPress}
      style={({ pressed }) => [
        {
          minHeight: sub ? 64 : 50,
          flexDirection: 'row',
          alignItems: 'center',
          gap: tokens.space[4],
          paddingHorizontal: tokens.space[5],
          paddingVertical: tokens.space[3],
          backgroundColor: pressed ? colors.hover : 'transparent',
          opacity: disabled || loading ? 0.4 : 1,
        },
        style,
      ]}
    >
      {leading && (
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {leading}
        </View>
      )}
      {IconComponent && <IconComponent size={20} color={destructive ? colors.wrong : colors.muted} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text color={textColor} weight={strong ? '600' : undefined} numberOfLines={truncate ? 1 : undefined}>
          {label}
        </Text>
        {!!sub && (
          <Text variant="caption" color="muted" numberOfLines={subLines}>
            {sub}
          </Text>
        )}
      </View>
      {loading && control !== 'toggle' && <Spinner size={20} color={colors.muted} />}
      {control === 'toggle' && <Switch embedded label={label} checked={on} disabled={disabled} loading={loading} onChange={(value) => onToggle?.(value)} />}
      {!loading && control === 'chevron' && (
        <View style={{ maxWidth: VALUE_MAX, flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] }}>
          {/* Une seule ligne : Android mesure parfois trop court et renvoyait la fin (« 7 / 7 ») à une ligne masquée. */}
          {!!value && (
            <Text color="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
              {value}
            </Text>
          )}
          {badge !== undefined && <CountBadge count={badge} />}
          {reports !== undefined && <CountBadge count={reports} tone="wrong" />}
          <CaretRightIcon size={14} color={colors.muted} />
        </View>
      )}
      {!loading && control === 'value' && (
        <Text color="muted" numberOfLines={1} style={{ maxWidth: VALUE_MAX }}>
          {value}
        </Text>
      )}
      {!loading && (control === 'check' || control === 'radio') && (
        <SelectIcon size={24} weight={on ? 'fill' : 'regular'} color={on ? colors.accentInk : colors.muted} />
      )}
      {!last && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            // Pleine largeur, comme le `border-b` du lab (formulaires.md § ListRow).
            left: 0,
            right: 0,
            bottom: 0,
            height: HAIRLINE,
            backgroundColor: colors.border,
          }}
        />
      )}
    </PressableScale>
  )
}
