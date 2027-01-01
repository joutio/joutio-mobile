import { countryFlag, countryName } from '@joutio/client/core/geo'
import { winRateOf, type SeekerCard as PlayerCard } from '@joutio/client/game'
import { titleLabel, type TopicItem } from '@joutio/client/topics'
import { SeekerCard } from '@/design-system'
import { formatNumber } from '@/features/topic/lib/format'
import { currentLanguage } from '@/lib/i18n'
import { playerAvatar } from '@/shared/utils/avatar'
import { tierOf } from '@/shared/utils/tier'

export type PlayerSeekerCardProps = {
  seeker: PlayerCard
  /** `null` : au hasard. */
  topic: TopicItem | null
  /** Temps restant d'une recherche ; `null` pour une partie rapide. */
  secondsLeft?: number | null
  total?: number
}

/** La carte d'un joueur qui attend un adversaire, ou la sienne. */
export function PlayerSeekerCard({ seeker, topic, secondsLeft, total }: PlayerSeekerCardProps) {
  const language = currentLanguage()
  const { player, rating, country } = seeker.player
  const winRate = winRateOf(seeker)
  const card = {
    name: player.pseudonym,
    src: playerAvatar(player),
    tier: tierOf(rating ?? 0),
    rating: rating ?? 0,
    country: country ? `${countryFlag(country)} ${countryName(country, language)}` : undefined,
    title: seeker.title ? titleLabel(seeker.title, language) : undefined,
    wins: winRate === null ? '–' : new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 0 }).format(winRate),
    games: formatNumber(seeker.duels),
    stake: seeker.ratingToWin,
    seconds: secondsLeft ?? undefined,
    total,
  }
  return topic ? (
    <SeekerCard
      {...card}
      topic={topic.name}
      category={topic.category}
      banner={topic.bannerUrl ?? undefined}
      pictogram={topic.pictogramUrl ?? undefined}
      official={topic.official}
    />
  ) : (
    <SeekerCard {...card} />
  )
}
