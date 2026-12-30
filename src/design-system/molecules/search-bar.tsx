import { useEffect, useState, type RefObject } from 'react'
import { StyleSheet, View, type TextInputInstance } from 'react-native'
import Animated, { interpolate, useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { SlidersHorizontalIcon } from '../icons'
import { animateTo, useReducedMotion } from '../motion'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { BarBackButton, BarButton } from '../atoms/bar-button'
import { TOP_BAR_HEIGHT } from '../lib/top-bar'
import { SearchField } from './search-field'
import { useT } from '@/lib/i18n'

export interface SearchFilter {
  label: string
  /** Nombre de filtres actifs. */
  badge?: number
  onPress: () => void
}

export interface SearchBarProps {
  open: boolean
  value: string
  onChange: (value: string) => void
  /** Flèche : l'appelant vide la recherche et referme la barre. */
  onClose: () => void
  /** Nom de la flèche ; sur une page de recherche, le retour. */
  closeLabel?: string
  onFocus?: () => void
  onBlur?: () => void
  /** Entrée : le clavier se range. */
  onSubmit?: () => void
  /** Filtres, à droite du champ. */
  filter?: SearchFilter
  placeholder?: string
  /** Nom accessible du champ. */
  label?: string
  inputRef?: RefObject<TextInputInstance | null>
  autoFocus?: boolean
  /** Distance du bord droit de la barre à celui de la loupe, d'où le champ s'étend et où il se replie. */
  loupeEnd?: number
}

const BUTTON = 44
/** Bords de la barre (`MorphingHeader`). */
const LEFT = tokens.space[4]
const RIGHT = tokens.space[4]
const GAP = tokens.space[3]
const FIELD_LEFT = LEFT + BUTTON + GAP

/**
 * Recherche posée sur toute la barre du haut (`navigation.md` § Recherche dans la barre) : flèche de retour, champ et Filtres. Le
 * champ s'étend depuis la loupe et s'y replie en transformations seules : sa découpe glisse avec le bord droit de la loupe, la
 * pilule glisse dans sa découpe. Fermée, elle reste montée, sans toucher ni lecture : le focus se prend dans le geste même.
 */
export function SearchBar({
  open,
  value,
  onChange,
  onClose,
  closeLabel,
  onFocus,
  onBlur,
  onSubmit,
  filter,
  placeholder,
  label,
  inputRef,
  autoFocus,
  loupeEnd = RIGHT,
}: SearchBarProps) {
  const t = useT()
  const { colors, radius } = useTheme()
  const reduced = useReducedMotion()
  const progress = useSharedValue(open ? 1 : 0)
  const [fieldWidth, setFieldWidth] = useState(0)
  useEffect(() => animateTo(progress, open ? 1 : 0, 'expand', reduced), [open, reduced, progress])

  const fieldRight = filter ? RIGHT + BUTTON + GAP : RIGHT
  const clipShift = fieldRight - loupeEnd
  const pillShift = Math.max(0, fieldWidth - BUTTON)
  // Repliée, la vraie loupe de la barre reprend la place, au même endroit.
  const shown = useAnimatedStyle(() => ({ opacity: progress.value > 0 ? 1 : 0 }))
  const background = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 0.5], [0, 1], 'clamp') }))
  const buttons = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0.4, 0.9], [0, 1], 'clamp') }))
  const clip = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - progress.value) * clipShift }] }), [clipShift])
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - progress.value) * pillShift }] }), [pillShift])

  return (
    <Animated.View
      pointerEvents={open ? 'auto' : 'none'}
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, height: TOP_BAR_HEIGHT, justifyContent: 'center' }, shown]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }, background]} />
      <Animated.View style={[{ position: 'absolute', left: LEFT }, buttons]}>
        <BarBackButton label={closeLabel ?? t('ds.closeSearch')} onPress={onClose} />
      </Animated.View>
      <Animated.View
        onLayout={(event) => setFieldWidth(event.nativeEvent.layout.width)}
        style={[{ marginLeft: FIELD_LEFT, marginRight: fieldRight, borderRadius: radius.full, overflow: 'hidden' }, clip]}
      >
        <Animated.View style={pill}>
          <SearchField
            value={value}
            onChange={onChange}
            placeholder={placeholder}
            label={label}
            onFocus={onFocus}
            onBlur={onBlur}
            onSubmit={onSubmit}
            inputRef={inputRef}
            autoFocus={autoFocus}
            expansion={progress}
            hidden={pillShift}
          />
        </Animated.View>
      </Animated.View>
      {filter && (
        <Animated.View style={[{ position: 'absolute', right: RIGHT }, buttons]}>
          <BarButton icon={SlidersHorizontalIcon} label={filter.label} badge={filter.badge} onPress={filter.onPress} />
        </Animated.View>
      )}
    </Animated.View>
  )
}

/** Barre d'une page de recherche : toujours ouverte, sa flèche est le retour. */
export function SearchPageBar(props: Omit<SearchBarProps, 'open' | 'loupeEnd'>) {
  return (
    <View style={{ height: TOP_BAR_HEIGHT }}>
      <SearchBar {...props} open />
    </View>
  )
}
