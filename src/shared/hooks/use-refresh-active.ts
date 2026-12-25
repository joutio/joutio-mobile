/** Ce qu'un hook de lecture de `@joutio/client` offre au tiré pour rafraîchir. */
interface Refetchable {
  refetch: () => Promise<unknown>
}

/**
 * Tirer pour rafraîchir une page : `refetch` des seules lectures de l'écran (aucune relecture globale du cache).
 * `refresh` sert à `Screen`, `ParallaxScreen`, `CollapsibleTabsScreen` et `PullToRefresh` (`onRefresh`), qui portent
 * le verrou et la vibration.
 */
export function useRefreshActive(...queries: Refetchable[]) {
  const refresh = () => Promise.all(queries.map((query) => query.refetch()))
  return { refresh }
}
