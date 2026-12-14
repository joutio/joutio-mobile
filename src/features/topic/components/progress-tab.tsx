import { memo } from 'react'
import { ListGroup, Skeleton, TabScrollView, TitleRow, tokens, useTabRefresh } from '@/design-system'
import { titleLabel } from '@joutio/client/topics'
import { useMyTitles, useTopicOverview, useWearTitle } from '../hooks/use-topic'
import { formatNumber, MASTERY_TIERS, MASTERY_XP } from '../lib/format'
import { useLanguage, useT } from '@/lib/i18n'

/** Onglet Progression : tous les titres du sujet et leurs conditions. Un seul porté. */
export const ProgressTab = memo(function ProgressTab({ topicId }: { topicId: string }) {
  const t = useT()
  const language = useLanguage()
  const overview = useTopicOverview(topicId)
  const titles = useMyTitles()
  const wear = useWearTitle()
  useTabRefresh('topic-titles', () => titles.refetch())
  if (!overview.data)
    return (
      <TabScrollView
        contentContainerStyle={{ gap: tokens.space[5], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }}
      >
        <Skeleton shape="row" />
        <Skeleton shape="row" />
        <Skeleton shape="row" />
      </TabScrollView>
    )
  const { topic, myProgress: progress, titles: overviewTitles } = overview.data
  const reached = progress ? MASTERY_TIERS.indexOf(progress.tier) : -1
  // Le premier titre demande au moins une partie humaine terminée (`ProfileUpdateService.updateEquippedTitle`).
  const played = (progress?.games ?? 0) > 0
  const label = (tier: (typeof MASTERY_TIERS)[number]) => titleLabel({ names: topic.names, titles: overviewTitles }, tier, language)

  return (
    <TabScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ gap: tokens.space[5], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }}
    >
      <ListGroup surface="surface">
        {MASTERY_TIERS.map((tier, index) => {
          const earned = played && index <= reached
          const key = `${topic.topicId}:${tier}`
          return (
            <TitleRow
              key={tier}
              tier={tier}
              title={label(tier)}
              progress={
                !earned && index === 0
                  ? { value: 0, label: t('topic.oneGameLeft') }
                  : !earned && progress && index > 0
                    ? {
                        value: Math.min(100, (progress.xp / MASTERY_XP[tier]) * 100),
                        label: t('topic.xpLeft', { xp: formatNumber(Math.max(0, MASTERY_XP[tier] - progress.xp)) }),
                      }
                    : undefined
              }
              locked={!earned}
              worn={titles.data?.equippedKey === key}
              wearing={wear.isPending && wear.variables === key}
              disabled={wear.isPending}
              onWear={() => wear.mutate(titles.data?.equippedKey === key ? null : key)}
              last={index === MASTERY_TIERS.length - 1}
            />
          )
        })}
      </ListGroup>
    </TabScrollView>
  )
})
