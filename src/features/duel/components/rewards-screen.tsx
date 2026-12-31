import { useResultScreen, type ResultScreen } from '@joutio/client/game'
import { cosmeticLookOf, nextStreakMilestone } from '@joutio/client/player'
import { titleLabel, type MasteryTier } from '@joutio/client/topics'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { BadgeUnlock, CosmeticUnlock, RankPromotion, StreakUnlock, TitleUnlock, tokens, UnlockSequence, UserCircleIcon, type TierCode } from '@/design-system'
import { openAvatarEditor } from '@/features/avatar'
import { ArticleVisual } from '@/features/profile/components/article-list'
import { badgeUnlockOf } from '@/features/profile/lib/badges'
import { useShare } from '@/features/share'
import { useWearTitle } from '@/features/topic/hooks/use-topic'
import { formatNumber, tierLabel } from '@/features/topic/lib/format'
import { useLanguage, useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { playerAvatar } from '@/shared/utils/avatar'
import { unlocksOf } from '../lib/unlocks'

const ORDER = Object.keys(tokens.tier) as TierCode[]

/** Récompenses d'un duel, écran poussé sur le résultat (`/result/{gameId}/rewards`) : le retour système le ferme. */
export function RewardsScreen() {
  const { gameId } = useLocalSearchParams<{ gameId: string }>()
  // Déjà lu par le résultat, resté dessous.
  const { data } = useResultScreen(gameId)
  return data ? <Rewards data={data} /> : null
}

function Rewards({ data }: { data: ResultScreen }) {
  const t = useT()
  const language = useLanguage()
  const shareLink = useShare()
  const wear = useWearTitle()
  const [step, setStep] = useState(0)
  const [wornTier, setWornTier] = useState<MasteryTier | null>(null)
  const { topic, me, mastery } = data
  const topicName = topic.name
  const myName = me.player.pseudonym
  const myAvatar = playerAvatar(me.player)
  const unlocks = unlocksOf(data)
  const current = unlocks[Math.min(step, unlocks.length - 1)]
  const share = () =>
    current &&
    shareLink({
      kind: 'topic',
      id: topic.topicId,
      message:
        current.kind === 'streak'
          ? t('result.shareStreak', { days: current.days })
          : current.kind === 'rank'
            ? t('result.shareRank', { tier: tierLabel(current.tier) })
            : current.kind === 'badge'
              ? t('result.shareBadge', { badge: badgeUnlockOf(current.badge, t, language).name })
              : current.kind === 'cosmetic'
                ? t('result.shareCosmetic', { cosmetic: cosmeticLookOf(current.cosmetic, t).title })
                : t('result.shareTitle', { topic: topicName }),
    })
  const pages = unlocks.map((unlock) => {
    if (unlock.kind === 'streak')
      return <StreakUnlock key="streak" days={unlock.days} nextRule={nextStreakMilestone(unlock.days) === 7 ? t('result.streakMicah') : undefined} />
    if (unlock.kind === 'rank') {
      const nextTier = ORDER[ORDER.indexOf(unlock.tier) + 1]
      return (
        <RankPromotion
          key={`rank-${unlock.tier}`}
          from={unlock.from}
          tier={unlock.tier}
          next={nextTier}
          name={myName}
          src={myAvatar}
          text={t('result.rankText')}
          nextRule={nextTier ? t('result.rankNext', { elo: formatNumber(tokens.tier[nextTier].minElo) }) : undefined}
        />
      )
    }
    if (unlock.kind === 'badge') {
      const shown = badgeUnlockOf(unlock.badge, t, language)
      return (
        <BadgeUnlock
          key={`badge-${unlock.badge.code}`}
          tier={unlock.badge.tier}
          badge={shown.name}
          family={shown.family}
          icon={shown.icon}
          text={shown.text}
          next={shown.next}
          nextRule={shown.nextRule}
        />
      )
    }
    if (unlock.kind === 'cosmetic') {
      const article = cosmeticLookOf(unlock.cosmetic, t)
      return (
        <CosmeticUnlock
          key={`cosmetic-${article.code}`}
          kind={article.type}
          announcement={article.announcement}
          visual={<ArticleVisual article={article} size="hero" />}
          title={article.title}
          text={article.use}
          action={
            article.emote
              ? { label: t('collection.see'), onPress: () => router.push('/profile/collection', { withAnchor: true }) }
              : { label: t('collection.try'), icon: UserCircleIcon, onPress: () => openAvatarEditor(article.avatarTrait?.trait) }
          }
        />
      )
    }
    // Le dernier palier atteint est celui de la maîtrise : son suivant et l'XP qui y mène viennent du serveur.
    const current = mastery?.tier === unlock.tier
    const nextTier = current ? (mastery?.nextTier ?? undefined) : undefined
    return (
      <TitleUnlock
        key={`title-${unlock.tier}`}
        tier={unlock.tier}
        title={titleLabel({ tier: unlock.tier, topicName, custom: unlock.title }, language)}
        topic={topicName}
        text={t('result.titleText')}
        next={nextTier}
        nextRule={nextTier && mastery ? t('result.titleNext', { xp: formatNumber(mastery.xp + mastery.remainingXp) }) : undefined}
        worn={wornTier === unlock.tier}
        wearing={wear.wearing?.topicId === topic.topicId && wear.wearing.tier === unlock.tier}
        onWear={() => wear.mutate({ topicId: topic.topicId, tier: unlock.tier }, { onSuccess: () => setWornTier(unlock.tier) })}
      />
    )
  })
  return <UnlockSequence pages={pages} step={step} onStepChange={setStep} onDone={() => router.back()} onShare={share} />
}
