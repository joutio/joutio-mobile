/** Traction (pt) qui déclenche le rafraîchissement au relâcher. */
export const PULL_THRESHOLD = 72

/** Défilement sur lequel la pastille s'efface en quittant le haut de la page. */
export const SCROLL_AWAY = 32

/**
 * Part effacée de la pastille (0 → 1) pour un contenu visible défilé de `scroll`. Pendant la lecture (`loading`), la
 * page est retenue `hold` points plus bas : la pastille s'efface dès que cette place se referme, avant que le contenu
 * ne passe dessous.
 */
export function pullAway(scroll: number, loading: number, hold: number) {
  'worklet'
  return Math.min(1, Math.max(0, scroll + hold * loading) / SCROLL_AWAY)
}

/**
 * Part restante de la pastille (1 → 0) pendant sa sortie : elle suit le contenu qui remonte. `held` est la place qu'il
 * occupait à la fin de la lecture, `scroll` sa position visible (négative tant qu'il est abaissé).
 */
export function pullRemaining(scroll: number, held: number) {
  'worklet'
  return held > 0 ? Math.min(1, Math.max(0, -scroll / held)) : 0
}
