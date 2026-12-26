import { tokens, type TierCode } from '@/design-system'
import { formatNumber, tierLabel } from '@/features/topic/lib/format'
import type { Language } from '@joutio/client/core/types'
import { titleLabel as topicTitleLabel, type TopicItem } from '@joutio/client/topics'
import { t } from '@/lib/i18n'

export const RANKS = Object.keys(tokens.tier) as TierCode[]

/** Libellé d'un titre du joueur (`TitleItem`, `EquippedTitleItem`) : le titre saisi par le sujet, sinon « Palier · Sujet ». */
export const titleLabel = (title: { tier: string; topic: TopicItem | null; title: string | null }, language: Language) =>
  topicTitleLabel({ tier: title.tier, topicName: title.topic?.name, custom: title.title }, language)

/** Condition d'un rang : « Moins de 400 Elo », « Dès 600 Elo ». */
export function rankRule(tier: TierCode) {
  const index = RANKS.indexOf(tier)
  const next = RANKS[index + 1]
  if (index === 0 && next) return t('ranks.below', { elo: formatNumber(tokens.tier[next].minElo) })
  return t('ranks.from', { elo: formatNumber(tokens.tier[tier].minElo) })
}

/** Avancement dans le rang courant : « Or · 856 », 28 %, « 144 Elo avant Platine ». */
export function rankProgress(tier: TierCode, rating: number) {
  const next = RANKS[RANKS.indexOf(tier) + 1]
  const label = t('common.dotPair', { a: tierLabel(tier), b: formatNumber(rating) })
  if (!next) return { label, progress: 100, next: t('ranks.top') }
  const from = tokens.tier[tier].minElo
  const to = tokens.tier[next].minElo
  return {
    label,
    progress: Math.round(((rating - from) / Math.max(1, to - from)) * 100),
    next: t('ranks.before', { elo: formatNumber(Math.max(0, to - rating)), tier: tierLabel(next) }),
  }
}
