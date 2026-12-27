import { useEffect } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { animateTo, useReducedMotion } from '../motion'
import { useTheme } from '../theme/theme-provider'
import { PressableScale, slopFor } from './pressable-scale'
import { Spinner } from './spinner'

/** Piste 51 × 31 et curseur de 27, comme `SwitchTrack` du lab. */
const TRACK = { width: 51, height: 31, padding: 2, thumb: 27 }
const TRAVEL = TRACK.width - TRACK.thumb - TRACK.padding * 2

/** Piste et curseur, sans comportement : pour un parent déjà interactif, comme `ListRow`. */
export function SwitchTrack({ checked, loading = false }: { checked: boolean; loading?: boolean }) {
  const { colors, radius } = useTheme()
  const reduced = useReducedMotion()
  const position = useSharedValue(checked ? TRAVEL : 0)
  useEffect(() => {
    animateTo(position, checked ? TRAVEL : 0, 'micro', reduced)
  }, [checked, position, reduced])
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: position.value }] }))
  return (
    <View
      style={{
        width: TRACK.width,
        height: TRACK.height,
        padding: TRACK.padding,
        borderRadius: radius.full,
        backgroundColor: checked ? colors.accent : colors.hover,
      }}
    >
      {/* Le curseur reste blanc dans les deux thèmes. */}
      <Animated.View
        style={[
          {
            width: TRACK.thumb,
            height: TRACK.thumb,
            borderRadius: radius.full,
            backgroundColor: colors.onMedia,
            alignItems: 'center',
            justifyContent: 'center',
          },
          thumb,
        ]}
      >
        {loading && <Spinner size={18} color={colors.muted} />}
      </Animated.View>
    </View>
  )
}

export interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  disabled?: boolean
  /** Réglage en cours d'envoi : spinner dans le curseur, interrupteur inactif, état servi inchangé. */
  loading?: boolean
  /** Dans une ligne déjà interactive (`ListRow`) : la ligne porte le nom, l'état et le toucher. */
  embedded?: boolean
  style?: StyleProp<ViewStyle>
}

export function Switch({ checked, onChange, label, disabled = false, loading = false, embedded = false, style }: SwitchProps) {
  if (embedded)
    return (
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={style}>
        <SwitchTrack checked={checked} loading={loading} />
      </View>
    )
  return (
    <PressableScale
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      pressedScale={1}
      haptic="selection"
      hitSlop={slopFor(TRACK.height, TRACK.width)}
      onPress={() => onChange(!checked)}
      style={[disabled && !loading && { opacity: 0.4 }, style]}
    >
      <SwitchTrack checked={checked} loading={loading} />
    </PressableScale>
  )
}
