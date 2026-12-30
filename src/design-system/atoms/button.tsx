import { createContext, useContext, type ComponentType, type ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { buttonColors, type ButtonTone, type ButtonVariant } from './button-styles'
import { PressableScale, slopFor, type PressableScaleProps } from './pressable-scale'
import { Spinner } from './spinner'
import { Text } from './text'

export type ButtonSize = 'L' | 'M' | 'S'

/** Hauteur visible ; M et S gardent une cible de 44 pt par `hitSlop`. */
const HEIGHT: Record<ButtonSize, number> = { L: 48, M: 40, S: 32 }
const PADDING: Record<ButtonSize, number> = { L: 20, M: tokens.space[5], S: tokens.space[4] }

/** Une icône de `icons.ts`, ou un logo qui garde ses propres couleurs. */
export type ButtonIcon = ComponentType<{ size: number; color: string }>

export interface ButtonProps extends Omit<PressableScaleProps, 'children' | 'style'> {
  variant?: ButtonVariant
  tone?: ButtonTone
  size?: ButtonSize
  full?: boolean
  icon?: ButtonIcon
  /** Écart entre l'icône et le libellé. */
  iconGap?: number
  iconPlacement?: 'leading' | 'trailing'
  /** Description sous le titre. Recommandé en L et M. */
  subtitle?: string
  meta?: string
  loading?: boolean
  /** Calque peint sur le fond, sous le libellé, découpé aux coins du bouton. */
  underlay?: ReactNode
  /** Libellé `font-normal` (barres : Annuler, Retour). */
  regular?: boolean
  style?: StyleProp<ViewStyle>
  children: ReactNode
}

/** Place d'un bouton à sa largeur dans une colonne : à gauche, au centre dans un état vide. */
export const ButtonAlignContext = createContext<'flex-start' | 'center'>('flex-start')

export function Button({
  variant = 'filled',
  tone = 'accent',
  size = 'L',
  full = false,
  icon: IconComponent,
  iconGap = tokens.space[3],
  iconPlacement = 'leading',
  subtitle,
  meta,
  loading = false,
  underlay,
  regular = false,
  disabled,
  style,
  children,
  accessibilityLabel,
  ...props
}: ButtonProps) {
  const { colors, radius } = useTheme()
  const align = useContext(ButtonAlignContext)
  const iconSize = size === 'S' ? 16 : 20
  const inactive = Boolean(disabled || loading)
  // Un bouton qui charge garde ses couleurs : seul un bouton indisponible prend les teintes désactivées.
  const unavailable = Boolean(disabled) && !loading
  const label = typeof children === 'string' ? children : undefined

  return (
    <PressableScale
      {...props}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? [label, subtitle, meta].filter(Boolean).join(', ')}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      hitSlop={slopFor(HEIGHT[size])}
      pressedScale={0.98}
      style={({ pressed }) => {
        const { background } = buttonColors(colors, variant, tone, pressed, unavailable)
        return [
          {
            minHeight: HEIGHT[size],
            minWidth: 44,
            paddingHorizontal: PADDING[size],
            paddingVertical: subtitle ? tokens.space[3] : 0,
            borderRadius: radius.sm,
            backgroundColor: background,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: tokens.space[3],
            // Ne s'étire pas dans une colonne ; dans une rangée, passer `alignSelf: 'center'` en `style`.
            alignSelf: full ? 'stretch' : align,
          },
          underlay ? { overflow: 'hidden' } : undefined,
          style,
        ]
      }}
    >
      {({ pressed }) => {
        const { foreground, opacity } = buttonColors(colors, variant, tone, pressed, unavailable)
        const indicator = loading ? <Spinner size={iconSize} color={foreground} /> : IconComponent && <IconComponent size={iconSize} color={foreground} />
        const textVariant = size === 'L' ? 'headline' : 'callout'
        return (
          <>
            {underlay}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: iconGap, opacity, flexShrink: 1, minWidth: 0 }}>
              {iconPlacement === 'leading' && indicator}
              {subtitle ? (
                <View style={{ alignItems: 'center' }}>
                  <Text variant={textVariant} weight={regular ? '400' : '600'} color={foreground} numberOfLines={1}>
                    {children}
                  </Text>
                  <Text variant="caption" color={foreground} style={{ opacity: 0.8 }}>
                    {subtitle}
                  </Text>
                </View>
              ) : (
                <Text variant={textVariant} weight={regular ? '400' : '600'} color={foreground} numberOfLines={1} style={{ flexShrink: 1 }}>
                  {children}
                </Text>
              )}
              {meta && (
                <Text variant={textVariant} mono weight="600" color={foreground} style={{ opacity: 0.65 }}>
                  {meta}
                </Text>
              )}
              {iconPlacement === 'trailing' && indicator}
            </View>
          </>
        )
      }}
    </PressableScale>
  )
}
