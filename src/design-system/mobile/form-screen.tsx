import type { ReactNode } from 'react'
import { FormTabs, type FormTabsProps } from './form-tabs'
import { View } from 'react-native'
import { tokens } from '../tokens.generated'
import { Screen } from './screen'

export interface FormScreenProps<T extends string = string> {
  title: string
  /** Contexte (sujet, joueur, question) sous le titre. */
  subtitle?: string
  /** Nom de la page précédente : nom accessible du retour. */
  back: string
  onBack: () => void
  /** Action d'envoi, en bas de l'écran et au-dessus du clavier. */
  footer: ReactNode
  /** Feuilles de choix et dialogues. */
  overlay?: ReactNode
  /** Onglets de saisie (langues) : remplacent `children`. */
  tabs?: FormTabsProps<T>
  /** Les enfants occupent l’écran et gèrent leur défilement (onglets à pastilles). */
  fill?: boolean
  /** Barre ‹ › OK au-dessus du clavier. */
  fieldToolbar?: boolean
  children?: ReactNode
}

/**
 * Écran de formulaire (`formulaires.md` § FormScreen) : tout ce qui se saisit ou s'envoie a son écran, jamais une feuille.
 * grand titre à chevron, champs qui défilent, envoi collé en bas et au-dessus du clavier, sans barre d'onglets.
 */
export function FormScreen<T extends string>({ title, subtitle, back, onBack, footer, overlay, tabs, fill = false, fieldToolbar, children }: FormScreenProps<T>) {
  return (
    <Screen
      // Contenu qui ne défile pas d'un bloc (aperçu fixe au-dessus d'onglets) : le titre reste dans la barre.
      largeTitle={{ title, subtitle, back, onBack, compact: fill }}
      stickyBottomBar
      fieldToolbar={fieldToolbar}
      scroll={!tabs && !fill}
      bottomBar={<View style={{ gap: tokens.space[3], paddingHorizontal: tokens.space[5], paddingVertical: tokens.space[3] }}>{footer}</View>}
      overlay={overlay}
      contentStyle={tabs || fill ? undefined : { gap: tokens.space[5], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[7] }}
    >
      {tabs ? <FormTabs {...tabs} /> : children}
    </Screen>
  )
}
