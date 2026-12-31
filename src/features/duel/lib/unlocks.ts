import type { ResultScreen } from '@joutio/client/game'
import type { BadgeItem, EarnedCosmeticItem } from '@joutio/client/player'
import type { MasteryTier } from '@joutio/client/topics'
import type { TierCode } from '@/design-system'
import { tierOf } from '@/shared/utils/tier'

export type Unlock =
  | { kind: 'streak'; days: number }
  | { kind: 'rank'; from: TierCode; tier: TierCode }
  | { kind: 'title'; tier: MasteryTier; title: string | null }
  | { kind: 'badge'; badge: BadgeItem }
  | { kind: 'cosmetic'; cosmetic: EarnedCosmeticItem }

/**
 * Déblocages de la partie, dans l'ordre de la spec (série, rang, titres, puis badges, chacun suivi des cosmétiques qu'il donne), tous décidés par le serveur :
 * le jour de série ouvert (`streakDay`), le palier d'Elo avant / après, les titres des paliers atteints
 * (`mastery.reachedTitles`) et les badges du duel. Un entraînement contre le bot ne débloque rien.
 */
export function unlocksOf(result: ResultScreen): Unlock[] {
  const unlocks: Unlock[] = result.streakDay ? [{ kind: 'streak', days: result.streakDay }] : []
  const elo = result.elo
  if (elo?.rated && elo.ratingChange > 0) {
    const from = tierOf(elo.rating - elo.ratingChange)
    const tier = tierOf(elo.rating)
    if (from !== tier) unlocks.push({ kind: 'rank', from, tier })
  }
  for (const reached of result.mastery?.reachedTitles ?? []) unlocks.push({ kind: 'title', tier: reached.tier, title: reached.title })
  for (const badge of result.badges) {
    unlocks.push({ kind: 'badge', badge })
    for (const cosmetic of badge.cosmetics) unlocks.push({ kind: 'cosmetic', cosmetic })
  }
  return unlocks
}
