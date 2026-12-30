import { useRef, useState, type RefObject } from 'react'
import { StyleSheet, TextInput, View, type StyleProp, type TextInputInstance, type ViewStyle } from 'react-native'
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated'
import { MagnifyingGlassIcon, XCircleIcon } from '../icons'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { PressableScale } from '../atoms/pressable-scale'
import { inputStyle, MAX_FONT_SCALE } from '../atoms/text'
import { t, useT } from '@/lib/i18n'

export interface SearchFieldProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  /** Nom accessible. */
  label?: string
  onSubmit?: () => void
  onFocus?: () => void
  onBlur?: () => void
  inputRef?: RefObject<TextInputInstance | null>
  /** Force l'état actif (catalogue). */
  active?: boolean
  autoFocus?: boolean
  /** De la loupe d'un bouton rond (0) au champ ouvert (1) : `SearchBar`, qui découpe la pilule. */
  expansion?: SharedValue<number>
  /** Largeur de la pilule que sa découpe cache, repliée. */
  hidden?: number
  style?: StyleProp<ViewStyle>
}

/** La loupe d'un `BarButton` : 22 pt au centre de 44, contre 20 pt à la marge du champ. */
const LOUPE = 20
const LOUPE_SCALE = 22 / LOUPE
const LOUPE_SHIFT = 22 - (tokens.space[5] + LOUPE / 2)
/** Bout arrondi de la pilule : la moitié de sa hauteur. */
const CAP = 22

/** Recherche en pilule, 44 pt : seule en tête d'une feuille, ou dans la barre du haut (`SearchBar`). */
export function SearchField({
  value,
  onChange,
  placeholder = t('home.search'),
  label = t('home.search'),
  onSubmit,
  onFocus,
  onBlur,
  inputRef,
  active = false,
  autoFocus,
  expansion,
  hidden = 0,
  style,
}: SearchFieldProps) {
  const t = useT()
  const { colors, radius } = useTheme()
  const [focused, setFocused] = useState(false)
  const localInput = useRef<TextInputInstance>(null)
  const loupeStyle = useAnimatedStyle(() => {
    const p = expansion?.value ?? 1
    return { transform: [{ translateX: (1 - p) * LOUPE_SHIFT }, { scale: interpolate(p, [0, 1], [LOUPE_SCALE, 1]) }] }
  })
  const restingLoupe = useAnimatedStyle(() => ({ opacity: 1 - (expansion?.value ?? 1) }))
  const contentStyle = useAnimatedStyle(() => ({ opacity: interpolate(expansion?.value ?? 1, [0.3, 0.8], [0, 1], 'clamp') }))
  // L'anneau entoure la partie visible de la pilule dès le début, comme sur le web : son bout droit, que la découpe
  // cacherait jusqu'à la fin, est redessiné sur le bord de la découpe le temps de l'extension.
  const ringStyle = useAnimatedStyle(() => ({ opacity: interpolate(expansion?.value ?? 1, [0, 0.3], [0, 1], 'clamp') }))
  const ringEndStyle = useAnimatedStyle(() => {
    const p = expansion?.value ?? 1
    return { opacity: p < 1 ? interpolate(p, [0, 0.3], [0, 1], 'clamp') : 0, transform: [{ translateX: (p - 1) * hidden }] }
  }, [hidden])
  const ring = { borderRadius: radius.full, boxShadow: `inset 0 0 0 2px ${colors.accent}` }

  return (
    <View
      style={[
        {
          alignSelf: 'stretch',
          minHeight: 44,
          flexDirection: 'row',
          alignItems: 'center',
          gap: tokens.space[3],
          paddingHorizontal: tokens.space[5],
          borderRadius: radius.full,
          backgroundColor: colors.raised,
        },
        style,
      ]}
    >
      <Animated.View style={loupeStyle}>
        <MagnifyingGlassIcon size={LOUPE} color={colors.muted} />
        <Animated.View style={[StyleSheet.absoluteFill, restingLoupe]}>
          <MagnifyingGlassIcon size={LOUPE} color={colors.text} />
        </Animated.View>
      </Animated.View>
      <Animated.View style={[{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] }, contentStyle]}>
        <TextInput
          ref={inputRef ?? localInput}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          accessibilityLabel={label}
          accessibilityRole="search"
          returnKeyType="search"
          autoCorrect={false}
          autoFocus={autoFocus}
          onSubmitEditing={onSubmit}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          onFocus={() => {
            setFocused(true)
            onFocus?.()
          }}
          onBlur={() => {
            setFocused(false)
            onBlur?.()
          }}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[inputStyle('body'), { flex: 1, minWidth: 0, paddingHorizontal: 0, color: colors.text }]}
        />
        {value !== '' && (
          <PressableScale accessibilityRole="button" accessibilityLabel={t('titles.clearSearch')} pressedScale={1} hitSlop={13} onPress={() => onChange('')}>
            <XCircleIcon size={18} weight="fill" color={colors.muted} />
          </PressableScale>
        )}
      </Animated.View>
      {(active || focused) && (
        <>
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, ring, ringStyle]} />
          {expansion && (
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, right: 0, width: CAP, overflow: 'hidden' }, ringEndStyle]}>
              <View style={[{ position: 'absolute', top: 0, bottom: 0, right: 0, width: 2 * CAP }, ring]} />
            </Animated.View>
          )}
        </>
      )}
    </View>
  )
}
