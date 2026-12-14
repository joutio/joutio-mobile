import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'
import { useAnimatedReaction, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useTabBarInset, withBottomInset } from './tab-bar-inset'

/**
 * Page d'onglets visible ou non. iOS ne fait remonter en haut au toucher de la barre d'état que si **un seul**
 * défilement de l'écran l'accepte (`scrollsToTop`) : les pages cachées du pager le refusent.
 */
export const TabPageActiveContext = createContext(true)

/** Onglet actif (posé), pour les éléments de l'écran qui en dépendent (barre du bas, bouton flottant). */
export const ActiveTabContext = createContext<string | undefined>(undefined)

/** Valeur de l'onglet actif, hors pages : l'écran parent n'a pas à garder un état d'onglet. */
export function useActiveTab<T extends string = string>(): T | undefined {
  return useContext(ActiveTabContext) as T | undefined
}

/** Page active ou non, pour un contenu qui en dépend (animation à l'arrivée, par exemple). */
export function useTabActive(): boolean {
  return useContext(TabPageActiveContext)
}

/**
 * Défilement de page d'onglets qui n'accepte `scrollsToTop` que sur la page visible ; son contenu finit au-dessus de
 * la tab bar native iOS (`useTabBarInset`).
 */
export function withActivePageScrollsToTop<P extends { scrollsToTop?: boolean }>(List: ComponentType<P>) {
  const Wrapped = (props: P) => {
    const active = useContext(TabPageActiveContext)
    const inset = useTabBarInset()
    // Padding, pas `contentInset` : la bibliothèque des onglets repliables gère elle-même l'inset bas de ses pages.
    const contentContainerStyle = withBottomInset((props as { contentContainerStyle?: StyleProp<ViewStyle> }).contentContainerStyle, inset)
    return <List {...props} contentContainerStyle={contentContainerStyle} scrollsToTop={active && props.scrollsToTop !== false} />
  }
  Wrapped.displayName = `ActivePage(${List.displayName ?? List.name ?? 'List'})`
  return Wrapped as ComponentType<P>
}

/**
 * Registre des relectures d'un écran à onglets : chaque page montée y enregistre son `refetch` (une clé par lecture,
 * pour dédupliquer une lecture partagée). Le tiré pour rafraîchir relit ainsi toute la page sans que l'écran parent
 * possède les lectures de ses onglets.
 */
export interface TabRefreshRegistry {
  register(key: string, refetch: () => unknown): () => void
  refresh(): Promise<unknown>
}

export function createTabRefreshRegistry(): TabRefreshRegistry {
  const entries = new Map<string, Map<object, () => unknown>>()
  return {
    register(key, refetch) {
      let handlers = entries.get(key)
      if (!handlers) {
        handlers = new Map()
        entries.set(key, handlers)
      }
      const token = {}
      handlers.set(token, refetch)
      return () => {
        const current = entries.get(key)
        if (!current) return
        current.delete(token)
        if (current.size === 0) entries.delete(key)
      }
    },
    refresh() {
      // Une clé = une lecture partagée : on ne la relit qu'une fois même si plusieurs onglets montés la déclarent.
      return Promise.all(
        [...entries.values()].flatMap((handlers) => {
          const first = handlers.values().next()
          return first.done ? [] : [first.value()]
        }),
      )
    },
  }
}

export const TabRefreshContext = createContext<TabRefreshRegistry | null>(null)

/** Un registre stable par écran à onglets. */
export function useTabRefreshRegistry(): TabRefreshRegistry {
  return useMemo(() => createTabRefreshRegistry(), [])
}

/** Déclare une lecture de l'onglet au tiré pour rafraîchir de l'écran (`key` identifie la lecture). */
export function useTabRefresh(key: string, refetch?: () => Promise<unknown> | void) {
  const registry = useContext(TabRefreshContext)
  const latest = useRef(refetch)
  latest.current = refetch
  useEffect(() => {
    if (!registry) return
    return registry.register(key, () => latest.current?.())
  }, [registry, key])
}

export interface TabActivation {
  /** Onglet sélectionné (barre d'onglets), mis à jour au tap. */
  index: number
  /** Onglet posé (pager arrivé à destination) : seul son contenu est actif. */
  activeIndex: number
  select(next: number): void
  settle(next: number): void
}

/**
 * Onglet sélectionné et onglet posé : au tap, le pager anime jusqu'à la cible et le contenu lourd n'est activé
 * qu'une fois l'animation terminée (`position` est la position fractionnaire du pager, lue sur le thread UI).
 * Un balayage est déjà posé quand le natif signale le changement (`settle`).
 */
export function useTabActivation(initialIndex: number, position: SharedValue<number>): TabActivation {
  const [index, setIndex] = useState(initialIndex)
  const [activeIndex, setActiveIndex] = useState(initialIndex)
  const target = useSharedValue(initialIndex)

  useAnimatedReaction(
    () => {
      const wanted = target.value
      return Math.abs(position.value - wanted) < 0.02 ? wanted : -1
    },
    (settled, previous) => {
      if (settled >= 0 && settled !== previous) scheduleOnRN(setActiveIndex, settled)
    },
  )

  const select = useCallback(
    (next: number) => {
      target.value = next
      setIndex((previous) => (previous === next ? previous : next))
    },
    [target],
  )
  const settle = useCallback(
    (next: number) => {
      target.value = next
      setIndex((previous) => (previous === next ? previous : next))
      setActiveIndex((previous) => (previous === next ? previous : next))
    },
    [target],
  )
  return { index, activeIndex, select, settle }
}

export interface TabSceneProps {
  /** Page actuellement posée. */
  active: boolean
  /** Page déjà activée : une fois montée, elle reste montée (position de défilement conservée). */
  mounted: boolean
  /** Squelette affiché avant la première activation. */
  fallback?: ReactNode
  children?: ReactNode
}

/**
 * Enveloppe d'une page d'onglets : contexte d'activité **par page** (seules la page quittée et la page entrante
 * changent de valeur au switch) et montage différé jusqu'à la première activation. Le contenu doit être un composant
 * mémoïsé (`memo`) qui possède ses données : les re-rendus du parent le laissent alors intact.
 */
export function TabScene({ active, mounted, fallback, children }: TabSceneProps) {
  return <TabPageActiveContext.Provider value={active}>{mounted ? children : fallback}</TabPageActiveContext.Provider>
}
