import { countryFlag, countryName } from '@joutio/client/core/geo'
import { playerName } from '@joutio/client/player'
import { ROUNDS, type DuelPlayerCard, type DuelScreen, type DuelSides } from '@joutio/client/game'
import { titleLabel } from '@joutio/client/topics'
import { useLanguage, useT } from '@/lib/i18n'
import { playerAvatar } from '@/shared/utils/avatar'
import { botTier, tierOf } from '@/shared/utils/tier'

/** Siège d'un joueur : avatar, palier de son Elo, Premium. */
const seatOf = (card: DuelPlayerCard | null | undefined) => ({
  src: playerAvatar(card?.player),
  premium: card?.player.premium ?? false,
  tier: card?.rating == null ? undefined : tierOf(card.rating),
})

/** Ce que l'arène et `VersusIntro` montrent des deux joueurs et du sujet. */
export function useDuelFaces(duel: DuelSides | null) {
  const t = useT()
  const language = useLanguage()
  const bot = duel?.botDifficulty != null
  const topic = duel?.topic.name ?? t('pending.duel')
  const category = duel?.topic.category ?? 'GENERAL'
  const official = duel?.topic.official ?? false
  const myName = duel ? playerName(duel.me.player, t) : t('common.me')
  const opponentName = bot ? t('topic.bot') : duel?.opponent ? playerName(duel.opponent.player, t) : t('topic.opponent')
  const mySeat = seatOf(duel?.me)
  const opponentCardSeat = seatOf(duel?.opponent)
  const opponentSeat = duel?.botDifficulty ? { ...opponentCardSeat, tier: botTier(duel.botDifficulty) } : opponentCardSeat
  const titleOf = (title: DuelScreen['myTitle'] | undefined) =>
    title ? { tier: title.tier, text: titleLabel({ tier: title.tier, topicName: title.topic?.name, custom: title.title }, language) } : undefined
  const countryLabel = (code?: string | null) => (code ? `${countryFlag(code)} ${countryName(code, language)}` : undefined)
  const versus = {
    me: { name: myName, ...mySeat, title: titleOf(duel?.myTitle), rating: duel?.me.rating ?? undefined, country: countryLabel(duel?.me.country) },
    opponent: {
      name: opponentName,
      ...opponentSeat,
      title: titleOf(duel?.opponentTitle),
      rating: duel?.opponent?.rating ?? undefined,
      country: countryLabel(duel?.opponent?.country),
      detail: bot ? t('room.training') : undefined,
    },
    topic,
    rounds: ROUNDS,
  }
  return { bot, topic, category, official, myName, opponentName, mySeat, opponentSeat, versus }
}
