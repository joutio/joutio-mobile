import type { BotDifficulty } from '@joutio/client/game'
import { tokens, type TierCode } from '@/design-system'

/** Palier d'un Elo : le plus haut dont le seuil `minElo` est atteint (tokens `tier`). */
export function tierOf(rating: number): TierCode {
  const tiers = Object.entries(tokens.tier) as [TierCode, { minElo: number }][]
  return tiers.reduce<TierCode>((best, [code, tier]) => (rating >= tier.minElo && tier.minElo >= tokens.tier[best].minElo ? code : best), 'FER')
}

/** Rang d'un Elo et le suivant (absent au rang maximal), avec leurs seuils. */
export function rankOf(rating: number): { tier: TierCode; floor: number; next?: { tier: TierCode; at: number } } {
  const codes = Object.keys(tokens.tier) as TierCode[]
  const tier = tierOf(rating)
  const next = codes[codes.indexOf(tier) + 1]
  return { tier, floor: tokens.tier[tier].minElo, next: next && { tier: next, at: tokens.tier[next].minElo } }
}

/** Cadre du robot, qui n'a pas d'Elo : le palier de sa difficulté. Affichage seulement. */
const BOT_TIERS: Record<BotDifficulty, TierCode> = { EASY: 'FER', NORMAL: 'OR', HARD: 'DIAMANT' }

export const botTier = (difficulty: BotDifficulty): TierCode => BOT_TIERS[difficulty]
