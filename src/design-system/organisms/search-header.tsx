import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { BackHandler, Keyboard, Platform, View, type TextInputInstance } from 'react-native'
import Animated, { Easing, FadeInRight, FadeOutRight, LayoutAnimationConfig } from 'react-native-reanimated'
import { SlidersHorizontalIcon } from '../icons'
import { useReducedMotion } from '../motion'
import { IconButton } from '../atoms/icon-button'
import { SearchField } from '../molecules/search-field'
import { tokens } from '../tokens.generated'
import { t } from '@/lib/i18n'

export interface SearchHeaderProps {
  searchVisible?: boolean
  onSearchingChange?: (searching: boolean) => void
  value: string
  onChange: (value: string) => void
  placeholder: string
  /** Absent : une recherche sans filtre, le champ prend toute la largeur. */
  onFilter?: () => void
  filterLabel?: string
  filterDot?: boolean
}

/** Le filtre sort avant qu'« Annuler » entre, et revient après sa sortie : jamais les deux à la fois. */
const HALF = tokens.motion.base.duration / 2
const EASING = Easing.bezier(...tokens.motion.base.easing.points)
const FILTER_IN = FadeInRight.delay(HALF).duration(HALF).easing(EASING)
const FILTER_OUT = FadeOutRight.duration(HALF).easing(EASING)

/** Joutio controls throughout: one input, Cancel in place of the filter. */
export function SearchHeader({
  onSearchingChange,
  searchVisible = true,
  value,
  onChange,
  placeholder,
  onFilter,
  filterLabel = t('topics.filters'),
  filterDot = false,
}: SearchHeaderProps) {
  const reduced = useReducedMotion()
  const [searching, setSearching] = useState(false)
  const active = useRef(false)
  const input = useRef<TextInputInstance>(null)
  const keyboardVisible = useRef(false)
  const blurFrame = useRef<ReturnType<typeof requestAnimationFrame> | null>(null)
  const restore = useCallback(() => {
    active.current = false
    setSearching(false)
    onSearchingChange?.(false)
  }, [onSearchingChange])
  const cancelPendingBlur = useCallback(() => {
    if (blurFrame.current !== null) cancelAnimationFrame(blurFrame.current)
    blurFrame.current = null
  }, [])
  const begin = useCallback(() => {
    cancelPendingBlur()
    // Un ancien keyboardDidHide peut arriver pendant la prise de focus suivante.
    // Seul un clavier montré pour CE focus peut ensuite fermer cette recherche.
    keyboardVisible.current = false
    active.current = true
    setSearching(true)
    onSearchingChange?.(true)
  }, [onSearchingChange, cancelPendingBlur])
  const blur = useCallback(() => {
    if (!active.current) return
    cancelPendingBlur()
    // Laisser RN actualiser le focus : une perte transitoire pendant le layout,
    // suivie d'un nouveau focus, ne doit pas annuler la remontée du champ.
    blurFrame.current = requestAnimationFrame(() => {
      blurFrame.current = null
      if (!input.current?.isFocused()) restore()
    })
  }, [restore, cancelPendingBlur])
  const end = useCallback(() => {
    cancelPendingBlur()
    keyboardVisible.current = false
    restore()
    input.current?.blur()
    Keyboard.dismiss()
  }, [restore, cancelPendingBlur])
  const cancel = useCallback(() => {
    onChange('')
    end()
  }, [onChange, end])

  useFocusEffect(useCallback(() => end, [end]))
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => {
      keyboardVisible.current = active.current && Boolean(input.current?.isFocused())
    })
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      const shownForThisFocus = keyboardVisible.current
      keyboardVisible.current = false
      if (active.current && shownForThisFocus) end()
    })
    const back =
      Platform.OS === 'android'
        ? BackHandler.addEventListener('hardwareBackPress', () => {
            if (!active.current) return false
            if (keyboardVisible.current) Keyboard.dismiss()
            else cancel()
            return true
          })
        : undefined
    return () => {
      show.remove()
      hide.remove()
      back?.remove()
      cancelPendingBlur()
    }
  }, [cancel, end, cancelPendingBlur])

  // Le filtre n'attend pas son tour à l'ouverture de l'écran.
  return (
    <LayoutAnimationConfig skipEntering>
      {searchVisible && (
        <View
          style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[3], paddingHorizontal: tokens.space[5], paddingVertical: tokens.space[3] }}
        >
          <SearchField
            style={{ flex: 1 }}
            value={value}
            onChange={onChange}
            placeholder={placeholder}
            label={placeholder}
            inputRef={input}
            onFocus={begin}
            onBlur={blur}
            onCancel={cancel}
            active={searching}
            cancelVisible={searching}
          />
          {onFilter && !searching && (
            <Animated.View entering={reduced ? undefined : FILTER_IN} exiting={reduced ? undefined : FILTER_OUT}>
              <IconButton
                icon={SlidersHorizontalIcon}
                label={filterLabel}
                variant="gray"
                tone="neutral"
                badge={filterDot ? 'dot' : undefined}
                onPress={onFilter}
              />
            </Animated.View>
          )}
        </View>
      )}
    </LayoutAnimationConfig>
  )
}
