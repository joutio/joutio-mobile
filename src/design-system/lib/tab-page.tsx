import { createContext, useContext, type ComponentType } from 'react'

/**
 * Page d'onglets visible ou non. iOS ne fait remonter en haut au toucher de la barre d'état que si **un seul**
 * défilement de l'écran l'accepte (`scrollsToTop`) : les pages cachées du pager le refusent.
 */
export const TabPageActiveContext = createContext(true)

/** Vrai quand la page d'onglets qui contient l'appelant est affichée : seules les pages entrante et sortante se rendent. */
export function useTabPageActive() {
  return useContext(TabPageActiveContext)
}

/**
 * Défilement de page d'onglets : n'accepte `scrollsToTop` que sur la page visible, et sans barre de défilement, comme
 * les autres défilements de l'app.
 */
export function withActivePageScrollsToTop<P extends { scrollsToTop?: boolean; showsVerticalScrollIndicator?: boolean }>(List: ComponentType<P>) {
  const Wrapped = (props: P) => {
    const active = useContext(TabPageActiveContext)
    return <List showsVerticalScrollIndicator={false} {...props} scrollsToTop={active && props.scrollsToTop !== false} />
  }
  Wrapped.displayName = `ActivePage(${List.displayName ?? List.name ?? 'List'})`
  return Wrapped as ComponentType<P>
}
