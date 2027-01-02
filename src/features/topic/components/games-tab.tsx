import type { MatchItem } from '@joutio/client/game'
import { playerName } from '@joutio/client/player'
import { View } from 'react-native'
import { Button, EmptyState, ListGroup, MatchRow, SectionHeader, SeeAllRow, Skeleton, SwordIcon, TabScrollView, Text, tokens } from '@/design-system'
import { t, useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { finishedMatches, groupByDay, matchOutcome, matchScore, openMatchResult } from '@/shared/utils/match'
import { dayLabel, formatNumber } from '../lib/format'

const subOf = (game: MatchItem) => {
  if (game.opponentType === 'BOT') return t('topic.training')
  if (game.xp === null) return undefined
  return t('common.xpSigned', { sign: game.xp >= 0 ? '+' : '−', xp: formatNumber(Math.abs(game.xp)) })
}

/** Onglet Parties : mes 10 dernières parties du sujet (`TopicScreen.recentGames`), groupées par jour. */
export function GamesTab({
  topicId,
  topicName,
  games,
  total,
  historyPath,
}: {
  topicId: string
  topicName: string
  /** `undefined` : l'écran se charge. */
  games: readonly MatchItem[] | undefined
  total: number
  historyPath: '/home/history' | '/topics/history' | '/profile/history' | '/social/history'
}) {
  const t = useT()
  // Parties terminées seulement : une partie en cours ou annulée n'a pas d'issue à montrer.
  const groups = groupByDay(
    finishedMatches(games ?? []),
    (game) => game.playedAt,
    (date) => dayLabel(date),
  )

  const openAll = () => router.push({ pathname: historyPath, params: { topicId, topicName, backLabel: t('pending.topic') } })

  return (
    <TabScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        flexGrow: 1,
        gap: tokens.space[5],
        paddingHorizontal: tokens.space[5],
        paddingTop: tokens.space[2],
        paddingBottom: tokens.space[7],
      }}
    >
      <SectionHeader
        title={t('topic.lastGames')}
        action={
          <Button variant="plain" size="S" onPress={openAll}>
            {t('home.seeAll')}
          </Button>
        }
      />
      {games === undefined ? (
        <>
          <Skeleton shape="row" />
          <Skeleton shape="row" />
          <Skeleton shape="row" />
        </>
      ) : groups.length === 0 ? (
        <EmptyState icon={SwordIcon} title={t('topic.noGamesTitle')} description={t('topic.noGamesText')} />
      ) : (
        groups.map((group) => (
          <View key={group.day} style={{ gap: tokens.space[3] }}>
            <Text variant="caption" weight="600" color="muted">
              {group.day}
            </Text>
            <ListGroup surface="surface">
              {group.items.map((game, index) => (
                <MatchRow
                  key={game.gameId}
                  topic={game.opponent ? playerName(game.opponent, t) : t(game.opponentType === 'BOT' ? 'topic.bot' : 'topic.opponent')}
                  category={game.topic?.category ?? 'GENERAL'}
                  pictogram={game.topic?.pictogramUrl ?? undefined}
                  image={game.topic?.bannerUrl ?? undefined}
                  sub={subOf(game)}
                  outcome={matchOutcome(game) ?? 'draw'}
                  score={matchScore(game)}
                  bot={game.opponentType === 'BOT'}
                  last={index === group.items.length - 1}
                  onPress={() => openMatchResult(game.gameId)}
                />
              ))}
            </ListGroup>
          </View>
        ))
      )}
      {games && <SeeAllRow total={total} shown={games.length} of="games" onPress={openAll} />}
    </TabScrollView>
  )
}
