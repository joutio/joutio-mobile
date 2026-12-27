import { View, type StyleProp, type ViewStyle } from 'react-native'
import type { Icon } from '../icons'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { buttonColors, type ButtonTone, type ButtonVariant } from './button-styles'
import { PressableScale, slopFor, type PressableScaleProps } from './pressable-scale'
import { Spinner } from './spinner'
import { Text } from './text'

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
  /** Sur une image : pastille `mediaScrim` et icône blanche (`onMedia`), dans les deux thèmes. */
  media?: boolean
  /** Icône pleine (état actif). */
  filled?: boolean
  /** Action en cours : spinner à la place de l'icône, bouton désactivé. */
  loading?: boolean
  style?: StyleProp<ViewStyle>
}

export function IconButton({
  icon: IconComponent,
  label,
  variant = 'plain',
  tone = 'neutral',
  size = 'M',
  badge,
  media = false,
  filled = false,
  disabled,
  loading = false,
  style,
  ...props
}: IconButtonProps) {
  const { colors, radius } = useTheme()
  const px = SIZE[size]
  const unavailable = Boolean(disabled) && !loading
  const badgeLabel = badge === 'dot' ? 'nouveau' : typeof badge === 'number' && badge > 0 ? `${badge}` : undefined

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
            {badge === 'dot' && (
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
            )}
            {typeof badge === 'number' && badge > 0 && <CountBadge count={badge} style={{ position: 'absolute', top: -2, right: -2 }} />}
          </>
        )
      }}
    </PressableScale>
  )
}

/** Pastille de compteur ambre, partagée avec BottomNav. */
export function CountBadge({ count, style }: { count: number; style?: StyleProp<ViewStyle> }) {
  const { colors, radius } = useTheme()
  return (
    <View
      style={[
        {
          minWidth: 22,
          height: 22,
          paddingHorizontal: tokens.space[2],
          borderRadius: radius.full,
          backgroundColor: colors.accent,
          borderWidth: 2,
          borderColor: colors.bg,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <Text variant="caption" weight="600" color="onAccent" style={{ lineHeight: 18 }}>
        {count > 9 ? '9+' : count}
      </Text>
    </View>
  )
}
