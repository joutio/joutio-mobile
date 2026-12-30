import { useId, useRef, useState } from 'react'
import { Pressable, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native'
import { WarningCircleIcon } from '../icons'
import { useFieldReveal } from '../lib/field-reveal'
import { HAIRLINE } from '../theme/hairline'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { useAnnounce } from './field'
import { inputStyle, MAX_FONT_SCALE, Text } from './text'

export interface FieldRowProps extends Omit<TextInputProps, 'style' | 'editable'> {
  label: string
  /** Aide, montrée pendant la saisie seulement. */
  hint?: string
  /** Toujours visible, à la place de l'aide. */
  error?: string
  /** Texte libre, par exemple `12 / 80`, montré pendant la saisie seulement. */
  counter?: string
  multiline?: boolean
  /** Dernière ligne de la carte : sans filet. */
  last?: boolean
}

/**
 * Champ posé dans une carte, comme une `ListRow` : le libellé au-dessus de la saisie, sans cadre propre. Toute la ligne donne le
 * focus ; un trait `accent` la signale. Pour quelques champs d'une même chose (Éditer le profil) ; ailleurs, `Field`.
 */
export function FieldRow({ label, hint, error, counter, multiline = false, last = false, onFocus, onBlur, onContentSizeChange, ...props }: FieldRowProps) {
  const { colors } = useTheme()
  const input = useRef<TextInputInstance>(null)
  const [focused, setFocused] = useState(false)
  const labelId = `${useId()}-label`
  const reveal = useFieldReveal()
  useAnnounce(error)
  return (
    <View ref={reveal.container} collapsable={false}>
      <Pressable
        accessible={false}
        onPress={() => input.current?.focus()}
        style={{ gap: tokens.space[1], paddingHorizontal: tokens.space[5], paddingVertical: 10 }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: tokens.space[3] }}>
          <Text variant="caption" color="muted" nativeID={labelId}>
            {label}
          </Text>
          {counter && (focused || error) && (
            <Text variant="caption" mono color={error ? 'wrong' : 'muted'}>
              {counter}
            </Text>
          )}
        </View>
        <TextInput
          {...props}
          ref={input}
          multiline={multiline}
          accessibilityLabel={label}
          accessibilityLabelledBy={labelId}
          accessibilityHint={error ?? hint}
          placeholderTextColor={colors.muted}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          onFocus={(event) => {
            setFocused(true)
            reveal.onFocus()
            onFocus?.(event)
          }}
          onBlur={(event) => {
            setFocused(false)
            reveal.onBlur()
            onBlur?.(event)
          }}
          onContentSizeChange={(event) => {
            if (multiline) reveal.onGrow()
            onContentSizeChange?.(event)
          }}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[inputStyle('body', multiline), { alignSelf: 'stretch', paddingHorizontal: 0, color: colors.text }]}
        />
        {error ? (
          <View accessibilityLiveRegion="assertive" style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] }}>
            <WarningCircleIcon size={16} weight="fill" color={colors.wrong} />
            <Text variant="caption" color="wrong" style={{ flexShrink: 1 }}>
              {error}
            </Text>
          </View>
        ) : (
          hint &&
          focused && (
            <Text variant="caption" color="muted">
              {hint}
            </Text>
          )
        )}
      </Pressable>
      {(focused || error) && (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 2, backgroundColor: error ? colors.wrong : colors.accent }}
        />
      )}
      {!last && <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: HAIRLINE, backgroundColor: colors.border }} />}
    </View>
  )
}
