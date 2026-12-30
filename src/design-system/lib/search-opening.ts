import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { BackHandler, Keyboard, type TextInputInstance } from 'react-native'

/**
 * Ouverture de la recherche dans la barre (`navigation.md` § Recherche dans la barre) : la loupe l'ouvre et donne le focus. Sortir
 * du champ, clavier rangé compris, la referme si elle est vide ; avec un texte, elle reste. Entrée et
 * Filtres rangent le clavier et la gardent ouverte, même vide. La flèche et le retour d'Android la vident et la referment. Quitter l'écran range le clavier et garde le texte.
 */
export function useSearchOpening(search: { value: string; onChange: (value: string) => void } | undefined, input: RefObject<TextInputInstance | null>) {
  const [opened, setOpened] = useState(false)
  const enabled = search !== undefined
  const searching = enabled && (opened || search.value !== '')
  const keyboardVisible = useRef(false)
  /** Clavier rangé par Entrée ou par Filtres : ce n'est pas quitter la recherche. */
  const kept = useRef(false)
  const blurFrame = useRef<ReturnType<typeof requestAnimationFrame> | null>(null)
  const onChange = useRef(search?.onChange)
  useEffect(() => {
    onChange.current = search?.onChange
  })

  const cancelPendingBlur = useCallback(() => {
    if (blurFrame.current !== null) cancelAnimationFrame(blurFrame.current)
    blurFrame.current = null
  }, [])
  const leave = useCallback(() => {
    cancelPendingBlur()
    keyboardVisible.current = false
    setOpened(false)
    input.current?.blur()
  }, [cancelPendingBlur, input])
  const close = useCallback(() => {
    leave()
    onChange.current?.('')
  }, [leave])
  const open = useCallback(() => {
    setOpened(true)
    input.current?.focus()
  }, [input])
  const onFocus = useCallback(() => {
    cancelPendingBlur()
    // Un ancien keyboardDidHide peut arriver pendant la prise de focus : seul un clavier montré pour CE focus la refermera.
    keyboardVisible.current = false
    kept.current = false
    setOpened(true)
  }, [cancelPendingBlur])
  const hideKeyboard = useCallback(() => {
    kept.current = true
    cancelPendingBlur()
    keyboardVisible.current = false
    input.current?.blur()
  }, [cancelPendingBlur, input])
  const onBlur = useCallback(() => {
    cancelPendingBlur()
    if (kept.current) return
    // Une perte de focus transitoire pendant la mise en page, suivie d'un nouveau focus, ne referme rien.
    blurFrame.current = requestAnimationFrame(() => {
      blurFrame.current = null
      if (!input.current?.isFocused()) setOpened(false)
    })
  }, [cancelPendingBlur, input])

  useEffect(() => {
    if (!enabled) return
    const show = Keyboard.addListener('keyboardDidShow', () => {
      keyboardVisible.current = Boolean(input.current?.isFocused())
    })
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      if (keyboardVisible.current) leave()
    })
    return () => {
      show.remove()
      hide.remove()
      cancelPendingBlur()
    }
  }, [enabled, input, leave, cancelPendingBlur])
  // Le retour d'Android n'est pris que par l'écran affiché ; iOS n'émet jamais cet événement.
  useFocusEffect(
    useCallback(() => {
      if (!searching) return
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        close()
        return true
      })
      return () => back.remove()
    }, [searching, close]),
  )
  useFocusEffect(useCallback(() => (enabled ? leave : undefined), [enabled, leave]))

  return { searching, open, close, onFocus, onBlur, hideKeyboard }
}
