import type { ReactNode, Ref } from 'react'
import { useCallback, useContext, useRef } from 'react'
import { Keyboard, ScrollView, type ScrollViewInstance, type ViewInstance, View } from 'react-native'
import { createTabList } from 'react-native-collapsible-tabs-native'
import { useKeyboardState } from 'react-native-keyboard-controller'
import { tokens } from '../tokens.generated'
import { FieldRevealContext } from './field-reveal'
import { KeyboardGapContext } from './keyboard-gap'
import { withActivePageScrollsToTop } from './tab-page'
import { TabsScrollView } from './tabs-scroll-view'

/**
 * Défilement d'une page d'onglets de saisie, décalé sous l'en-tête et les onglets. Un `ScrollView` simple :
 * `KeyboardAwareScrollView` change à chaud la classe de la vue native, que les onglets observent (KVO) : iOS plante.
 */
const FormPageScroller = withActivePageScrollsToTop(createTabList(ScrollView))

export interface FormTabsProps<T extends string> {
  /** Nom accessible de la barre d'onglets. */
  label: string
  value: T
  onChange: (value: T) => void
  /** Commun à toutes les pages : défile au-dessus des onglets. */
  header?: ReactNode
  /** Les champs de chaque page ; tous appartiennent au même formulaire. */
  pages: readonly { value: T; label: string; content: ReactNode }[]
  /** Marge en bas de page (zone sûre comprise quand l'écran n'a pas de barre basse). */
  paddingBottom?: number
}

/** Page d'onglets de saisie : le champ touché reste entier au-dessus du clavier et de la barre d'envoi. */
function FormPage({ children, paddingBottom }: { children: ReactNode; paddingBottom: number }) {
  const keyboardGap = useContext(KeyboardGapContext)
  // Place pour faire défiler le dernier champ au-dessus du clavier et de la barre d'envoi qui le suit.
  const keyboardSpace = useKeyboardState((state) => (state.isVisible ? state.height + keyboardGap : 0))
  const scroll = useRef<ScrollViewInstance | null>(null)
  const offset = useRef(0)
  const reveal = useCallback(
    (node: ViewInstance) => {
      const keyboard = Keyboard.metrics()
      if (!keyboard) return
      node.measureInWindow((_x, y, _width, height) => {
        const overflow = y + height - (keyboard.screenY - keyboardGap)
        if (overflow > 0) scroll.current?.scrollTo({ y: offset.current + overflow, animated: true })
      })
    },
    [keyboardGap],
  )
  return (
    <FieldRevealContext.Provider value={reveal}>
      <FormPageScroller
        ref={scroll as Ref<never>}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onScroll={(event) => {
          offset.current = event.nativeEvent.contentOffset.y
        }}
        contentContainerStyle={{ gap: tokens.space[5], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: paddingBottom + keyboardSpace }}
      >
        {children}
      </FormPageScroller>
    </FieldRevealContext.Provider>
  )
}

/**
 * Onglets de saisie (`formulaires.md` § Onglets de langue) : `TabsScrollView`, barre collée sous la barre du haut, pages
 * à balayer. La saisie est tenue par le formulaire, elle est conservée d'une page à l'autre.
 */
export function FormTabs<T extends string>({ label, value, onChange, header, pages, paddingBottom = tokens.space[7] }: FormTabsProps<T>) {
  return (
    <TabsScrollView<T>
      label={label}
      value={value}
      onChange={(next) => {
        // Le clavier ne reste pas ouvert sur un champ de la page quittée.
        Keyboard.dismiss()
        onChange(next)
      }}
      header={header ? <View style={{ paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3] }}>{header}</View> : undefined}
      scrollToTopPill={false}
      pages={pages.map((page) => ({ value: page.value, label: page.label, content: <FormPage paddingBottom={paddingBottom}>{page.content}</FormPage> }))}
    />
  )
}
