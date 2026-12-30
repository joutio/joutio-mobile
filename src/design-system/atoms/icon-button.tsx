import { View, type StyleProp, type ViewStyle } from 'react-native'
import type { Icon } from '../icons'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { buttonColors, type ButtonTone, type ButtonVariant } from './button-styles'
import { CountBadge } from './count-badge'
import { PressableScale, slopFor, type PressableScaleProps } from './pressable-scale'
import { Spinner } from './spinner'
import { useT } from '@/lib/i18n'

export type IconButtonSize = 'L' | 'M' | 'S'

const SIZE: Record<IconButtonSize, number> = { L: 48, M: 44, S: 36 }
const ICON_SIZE: Record<IconButtonSize, number> = { L: 24, M: 22, S: 18 }

export interface IconButtonProps extends Omit<PressableScaleProps, 'children' | 'style' | 'accessibilityLabel'> {
  icon: Icon
  /** Nom accessible, obligatoire : le bouton n'a pas de texte visible. */
  label: string
  variant?: ButtonVariant
  tone?: ButtonTone
  size?: IconButtonSize
  badge?: number | 'dot'
  /** Signalements à traiter, en rouge : staff seulement. Même place que `badge`. */
  reports?: number
  /** Sur une image : pastille `mediaScrim` et icône blanche (`onMedia`), dans les deux thèmes. */
  media?: boolean
  /** Icône pleine (état actif). */
  filled?: boolean
  /** Action en cours : spinner à la place de l'icône, bouton désactivé. */
  loading?: boolean
  style?: StyleProp<ViewStyle>
}

/** Pastilles d'un bouton rond : ce qui attend, ou des signalements. */
export function ButtonBadge({ badge, reports = 0 }: Pick<IconButtonProps, 'badge' | 'reports'>) {
  const { colors, radius } = useTheme()
  const corner = { position: 'absolute', top: -tokens.space[2], right: -tokens.space[2] } as const
  if (reports > 0) return <CountBadge count={reports} tone="wrong" outlined style={corner} />
  if (typeof badge === 'number') return <CountBadge count={badge} outlined style={corner} />
  if (badge !== 'dot') return null
  return (
    <View
      style={{
        position: 'absolute',
        top: 8,
        right: 8,
        width: 8,
        height: 8,
        borderRadius: radius.full,
        backgroundColor: colors.wrong,
        borderWidth: 2,
        borderColor: colors.bg,
        boxSizing: 'content-box',
      }}
    />
  )
}

export function IconButton({
  icon: IconComponent,
  label,
  variant = 'plain',
  tone = 'neutral',
  size = 'M',
  badge,
  reports = 0,
  media = false,
  filled = false,
  disabled,
  loading = false,
  style,
  ...props
}: IconButtonProps) {
  const t = useT()
  const { colors, radius } = useTheme()
  const px = SIZE[size]
  const unavailable = Boolean(disabled) && !loading
  const badgeLabel = reports > 0 ? t('ds.toHandle', { count: reports }) : badge === 'dot' ? 'nouveau' : typeof badge === 'number' && badge > 0 ? `${badge}` : undefined

  return (
    <PressableScale
      {...props}
      accessibilityRole="button"
      accessibilityLabel={badgeLabel ? `${label}, ${badgeLabel}` : label}
      accessibilityState={{ disabled: Boolean(disabled || loading), busy: loading }}
      disabled={disabled || loading}
      hitSlop={slopFor(px, px)}
      pressedScale={0.94}
      style={({ pressed }) => [
        {
          width: px,
          height: px,
          borderRadius: radius.full,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: media && !unavailable ? colors.mediaScrim : buttonColors(colors, media ? 'gray' : variant, tone, pressed, unavailable).background,
        },
        style,
      ]}
    >
      {({ pressed }) => {
        const tinted = buttonColors(colors, variant, tone, pressed, unavailable)
        // Sur une image, désactivé : pastille pleine, la variante `plain` comprise.
        const foreground = media && !unavailable ? colors.onMedia : tinted.foreground
        const { opacity } = tinted
        return (
          <>
            <View style={{ opacity }}>
              {loading ? (
                <Spinner size={ICON_SIZE[size]} color={foreground} />
              ) : (
                <IconComponent size={ICON_SIZE[size]} color={foreground} weight={filled ? 'fill' : 'regular'} />
              )}
            </View>
            <ButtonBadge badge={badge} reports={reports} />
          </>
        )
      }}
    </PressableScale>
  )
}
