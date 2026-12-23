import type { MatchItem } from '@joutio/client/game'
import type { MatchOutcome } from '@/design-system'
import { router } from '@/shared/navigation/router'

/** Parties d'une liste (`MatchItem`) : issue affichable, regroupement par jour et ouverture du résultat. */

const OUTCOMES: Partial<Record<MatchItem['outcome'], MatchOutcome>> = { WIN: 'win', LOSS: 'loss', DRAW: 'draw' }

/** Issue d'une partie terminée ; `undefined` pour une partie en cours ou annulée, qui n'a rien à montrer. */
export const matchOutcome = (game: MatchItem): MatchOutcome | undefined => OUTCOMES[game.outcome]

/** Les parties terminées, dans leur ordre. */
export const finishedMatches = (games: readonly MatchItem[]) => games.filter((game) => matchOutcome(game) !== undefined)

/** Score vu du joueur : « 5 · 3 ». */
export const matchScore = (game: MatchItem) => `${game.score} · ${game.opponentScore}`

/** Groupes consécutifs d'éléments datés, sous l'étiquette de leur jour (`label`). */
export function groupByDay<T>(items: readonly T[], dateOf: (item: T) => string, label: (date: Date) => string) {
  const groups: { day: string; items: T[] }[] = []
  for (const item of items) {
    const day = label(new Date(dateOf(item)))
    const last = groups[groups.length - 1]
    if (last?.day === day) last.items.push(item)
    else groups.push({ day, items: [item] })
  }
  return groups
}

/** Ouvre le résultat d'une partie : l'écran lit tout le reste. */
export const openMatchResult = (gameId: string) => router.push({ pathname: '/result/[gameId]', params: { gameId } })
