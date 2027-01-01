import { useCallback, useContext, useRef, type ReactNode, type Ref } from 'react'
import { Keyboard, ScrollView, View, type ScrollViewInstance, type ViewInstance } from 'react-native'
import { createTabList } from 'react-native-collapsible-tabs-native'
import { useKeyboardState } from 'react-native-keyboard-controller'
import { useBusyScreen } from '@/lib/busy'
import { FieldRevealContext } from '../lib/field-reveal'
import { KeyboardGapContext } from '../lib/keyboard-gap'
import { withActivePageScrollsToTop } from '../lib/tab-page'
import { BottomActions } from '../organisms/bottom-bar'
import { TabsScrollView } from '../organisms/tabs-scroll-view'
import { tokens } from '../tokens.generated'
import { Screen } from './screen'

/**
 * Défilement d'une page d'onglets de saisie, décalé sous l'en-tête et les onglets. Un `ScrollView` simple :
 * `KeyboardAwareScrollView` change à chaud la classe de la vue native, que les onglets observent (KVO) : iOS plante.
 */
const FormPageScroller = withActivePageScrollsToTop(createTabList(ScrollView))

/** Onglets de saisie (`formulaires.md` § Onglets de langue). */
export interface FormTabs<T extends string> {
  /** Nom accessible de la barre d'onglets. */
  label: string
  value: T
  onChange: (value: T) => void
  /** Commun à toutes les pages : défile au-dessus des onglets. */
  header?: ReactNode
  /** Les champs de chaque page ; tous appartiennent au même formulaire. */
  pages: readonly { value: T; label: string; content: ReactNode }[]
}

export interface FormScreenProps<T extends string = string> {
  title: string
  /** Contexte (sujet, joueur, question) sous le titre. */
  subtitle?: string
  /** Nom de la page précédente : nom accessible du retour. */
  back: string
  onBack: () => void
  /** Action d'envoi, en bas de l'écran ; au-dessus du clavier quand l'écran n'a qu'un champ. */
  footer: ReactNode
  /** Feuilles de choix et dialogues. */
  overlay?: ReactNode
  /** Onglets de saisie (langues), collés sous la barre et à balayer : remplacent `children`. */
  tabs?: FormTabs<T>
  /** Les enfants occupent l’écran et gèrent leur défilement (onglets à pastilles). */
  fill?: boolean
  /** Plusieurs champs : barre ‹ › OK au-dessus du clavier, qui couvre l'envoi le temps de la saisie. */
  fieldToolbar?: boolean
  children?: ReactNode
}

/** Page d'onglets de saisie : le champ touché reste entier au-dessus du clavier et de la barre d'envoi. */
function FormPage({ children }: { children: ReactNode }) {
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
        contentContainerStyle={{
          gap: tokens.space[5],
          paddingHorizontal: tokens.space[5],
          paddingTop: tokens.space[2],
          paddingBottom: tokens.space[7] + keyboardSpace,
        }}
      >
        {children}
      </FormPageScroller>
    </FieldRevealContext.Provider>
  )
}

/**
 * Écran de formulaire (`formulaires.md` § FormScreen) : tout ce qui se saisit ou s'envoie a son écran, jamais une feuille.
 * Grand titre à chevron, champs qui défilent, envoi collé en bas, sans barre d'onglets. La saisie
 * des onglets est tenue par le formulaire : elle est conservée d'une page à l'autre.
 */
export function FormScreen<T extends string>({
  title,
  subtitle,
  back,
  onBack,
  footer,
  overlay,
  tabs,
  fill = false,
  fieldToolbar = false,
  children,
}: FormScreenProps<T>) {
  useBusyScreen()
  return (
    <Screen
      title={title}
      subtitle={subtitle}
      back={back}
      onBack={onBack}
      // Contenu qui ne défile pas d'un bloc (aperçu fixe au-dessus d'onglets) : le titre reste dans la barre.
      compact={fill}
      stickyBottomBar={!fieldToolbar}
      fieldToolbar={fieldToolbar}
      scroll={!tabs && !fill}
      bottomBar={<BottomActions>{footer}</BottomActions>}
      overlay={overlay}
      contentStyle={
        tabs || fill ? undefined : { gap: tokens.space[5], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[7] }
      }
    >
      {tabs ? (
        <TabsScrollView<T>
          label={tabs.label}
          value={tabs.value}
          onChange={(next) => {
            // Le clavier ne reste pas ouvert sur un champ de la page quittée.
            Keyboard.dismiss()
            tabs.onChange(next)
          }}
          intro={tabs.header ? <View style={{ paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3] }}>{tabs.header}</View> : undefined}
          scrollToTopPill={false}
          pages={tabs.pages.map((page) => ({ value: page.value, label: page.label, content: <FormPage>{page.content}</FormPage> }))}
        />
      ) : (
        children
      )}
    </Screen>
  )
}
