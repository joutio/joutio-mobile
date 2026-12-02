import { customTitle } from '@joutio/client/authoring'
import type { TierCode } from '@/design-system'
import { currentLanguage, t, tierKey } from '@/lib/i18n'
import { topicName } from '@/shared/utils/topic-name'
import { useTopic } from '@joutio/client/topics'

/**
 * Nom du titre porté (`topicId:TIER`) : les vues ne portent que la clé, le nom vient des titres du sujet, avec le repli
 * « Palier · Sujet » (même règle que la fiche joueur).
 */
export function useEquippedTitle(key: string | null | undefined): string | undefined {
  const [topicId = '', tier] = (key ?? '').split(':') as [string?, TierCode?]
  const live = useTopic(topicId || undefined).data
  if (!tier || !live) return undefined
  const topic = topicName(live.names)
  return customTitle(live.titles, tier, currentLanguage()) ?? t('workshop.tierTitle', { tier: t(tierKey(tier)), topic })
}
