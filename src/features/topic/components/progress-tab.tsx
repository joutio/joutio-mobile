import { titleLabel, type MasteryItem, type TopicTitleItem } from '@joutio/client/topics'
import { ListGroup, TabScrollView, TitleRow, tokens } from '@/design-system'
import { useLanguage, useT } from '@/lib/i18n'
import { useWearTitle } from '../hooks/use-topic'
import { formatNumber } from '../lib/format'

/** Onglet Progression : les sept titres du sujet (`TopicScreen.titles`) et leurs conditions. Un seul porté. */
export function ProgressTab({
  topicId,
  topicName,
  mastery,
  titles,
}: {
  topicId: string
  topicName: string
  mastery: MasteryItem
  titles: readonly TopicTitleItem[]
}) {
  const t = useT()
  const language = useLanguage()
  const wear = useWearTitle()

  // Un titre verrouillé dit ce qui manque : le premier une partie humaine terminée, les suivants l'XP de leur seuil.
  const progressOf = (title: TopicTitleItem, index: number) => {
    if (title.unlockedAt !== null) return undefined
    if (index === 0) return { value: 0, label: t('topic.oneGameLeft') }
    return {
      value: Math.min(100, (mastery.xp / title.xpThreshold) * 100),
      label: t('topic.xpLeft', { xp: formatNumber(Math.max(0, title.xpThreshold - mastery.xp)) }),
    }
  }

  return (
    <TabScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ gap: tokens.space[5], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }}
    >
      <ListGroup surface="surface">
        {titles.map((title, index) => (
          <TitleRow
            key={title.tier}
            tier={title.tier}
            title={titleLabel({ tier: title.tier, topicName, custom: title.title }, language)}
            progress={progressOf(title, index)}
            locked={title.unlockedAt === null}
            worn={title.worn}
            wearing={(title.worn && wear.takingOff) || (wear.wearing?.topicId === topicId && wear.wearing.tier === title.tier)}
            disabled={wear.isPending}
            onWear={() => wear.mutate(title.worn ? null : { topicId, tier: title.tier })}
            last={index === titles.length - 1}
          />
        ))}
      </ListGroup>
    </TabScrollView>
  )
}
