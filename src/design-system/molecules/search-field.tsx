import { useRef, useState, type RefObject } from 'react'
import { TextInput, View, type TextInputInstance, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { Easing, FadeInRight, FadeOutRight } from 'react-native-reanimated'
import { useReducedMotion } from '../motion'
import { MagnifyingGlassIcon, XCircleIcon } from '../icons'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { Button } from '../atoms/button'
import { PressableScale } from '../atoms/pressable-scale'
import { inputStyle, MAX_FONT_SCALE } from '../atoms/text'
import { t, useT } from '@/lib/i18n'

export interface SearchFieldProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  /** Nom accessible. */
  label?: string
  /** Affiche « Annuler » pendant la saisie. */
  onCancel?: () => void
  onSubmit?: () => void
  onFocus?: () => void
  onBlur?: () => void
  inputRef?: RefObject<TextInputInstance | null>
  /** Contrôle l’annulation indépendamment du texte et du clavier (en-tête de liste). */
  cancelVisible?: boolean
  /** Force l'état actif (catalogue). */
  active?: boolean
  autoFocus?: boolean
  style?: StyleProp<ViewStyle>
}

/** « Annuler » prend la place libérée : il entre quand elle est vide, et la rend avant qu'on la reprenne. */
const HALF = tokens.motion.base.duration / 2
const EASING = Easing.bezier(...tokens.motion.base.easing.points)
const CANCEL_IN = FadeInRight.delay(HALF).duration(HALF).easing(EASING)
const CANCEL_OUT = FadeOutRight.duration(HALF).easing(EASING)

/**
 * Recherche en pilule, 44 pt. Dans un écran, collée sous la barre du haut (`Screen` `sticky`). « Annuler » apparaît et
 * disparaît en glissant ; le champ prend sa largeur d'un coup, sans animation de mise en page ; rien ne bouge sous
 * mouvement réduit (réglage système).
 */
export function SearchField({
  value,
  onChange,
  placeholder = t('home.search'),
  label = t('home.search'),
  onCancel,
  onSubmit,
  onFocus,
  onBlur,
  inputRef,
  cancelVisible,
  active = false,
  autoFocus,
  style,
}: SearchFieldProps) {
  const t = useT()
  const { colors, radius } = useTheme()
  const [focused, setFocused] = useState(false)
  const localInput = useRef<TextInputInstance>(null)
  const input = inputRef ?? localInput
  const reduced = useReducedMotion()
  const engaged = active || focused || value !== ''

  return (
    <View style={[{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] }, style]}>
      <View
        style={{
          flex: 1,
          minWidth: 0,
          minHeight: 44,
          flexDirection: 'row',
          alignItems: 'center',
          gap: tokens.space[3],
          paddingHorizontal: tokens.space[5],
          borderRadius: radius.full,
          backgroundColor: colors.raised,
          boxShadow: active || focused ? `inset 0 0 0 2px ${colors.accent}` : undefined,
        }}
      >
        <MagnifyingGlassIcon size={20} color={colors.muted} />
        <TextInput
          ref={input}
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
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={t('titles.clearSearch')}
            pressedScale={1}
            hitSlop={13}
            onPress={() => {
              onChange('')
            }}
          >
            <XCircleIcon size={18} weight="fill" color={colors.muted} />
          </PressableScale>
        )}
      </View>
      {onCancel && (cancelVisible ?? engaged) && (
        <Animated.View entering={reduced ? undefined : CANCEL_IN} exiting={reduced ? undefined : CANCEL_OUT} style={{ alignSelf: 'center' }}>
          <Button
            variant="plain"
            size="S"
            // Sans marge propre : « Annuler » s'aligne sur la marge de l'écran et laisse sa largeur au champ.
            style={{ paddingHorizontal: 0 }}
            onPress={() => {
              input.current?.blur()
              onCancel()
            }}
          >
            {t('topic.cancel')}
          </Button>
        </Animated.View>
      )}
    </View>
  )
}
