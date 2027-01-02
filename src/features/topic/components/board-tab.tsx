import { router } from '@/shared/navigation/router'
import { Button, EmptyState, ListGroup, Podium, PlayerRow, RankingGap, SectionHeader, Skeleton, TabScrollView, Text, tokens, TrophyIcon } from '@/design-system'
import { rankBeyond, type LeaderboardRowItem, type RankBeyond } from '@joutio/client/topics'
import { useOpenPlayer } from '@/features/me'
import { formatNumber } from '../lib/format'
import { playerAvatar } from '@/shared/utils/avatar'
import { useT } from '@/lib/i18n'

/** Une ligne de classement : ouvre la fiche du joueur. */
export function BoardRow({ entry, highlight, last }: { entry: LeaderboardRowItem; highlight: boolean; last: boolean }) {
  const openPlayer = useOpenPlayer()
  return (
    <PlayerRow
      rank={entry.rank}
      name={entry.player.pseudonym}
      premium={entry.player.premium}
      onPress={openPlayer(entry.player.playerId)}
      src={playerAvatar(entry.player)}
      trail={formatNumber(entry.xp)}
      highlight={highlight}
      last={last}
    />
  )
}

/** Le joueur connecté, classé plus loin que les rangs affichés : il ferme la liste, après « … » (`RankingList` du lab). */
export function BeyondRow({ beyond }: { beyond: RankBeyond }) {
  return (
    <>
      {beyond.skipped && <RankingGap {...beyond.skipped} />}
      <BoardRow entry={beyond.me} highlight last />
    </>
  )
}

type TopicBoardProps = {
  topicId: string
  topicName: string
  /** `undefined` : l'écran se charge. */
  rows: readonly LeaderboardRowItem[] | undefined
  me: LeaderboardRowItem | null
  rankingsPath: '/home/rankings' | '/topics/rankings' | '/profile/rankings' | '/social/rankings'
}

/** Onglet Classement de la fiche sujet. */
export function BoardTab(props: TopicBoardProps) {
  return (
    <TabScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        flexGrow: 1,
        gap: tokens.space[4],
        paddingHorizontal: tokens.space[5],
        paddingTop: tokens.space[2],
        paddingBottom: tokens.space[7],
      }}
    >
      <TopicBoard {...props} />
    </TabScrollView>
  )
}

/** Top 10 depuis toujours (`TopicScreen.leaderboard`) : podium, rangs 4 à 10, puis le joueur s'il est plus loin. */
export function TopicBoard({ topicId, topicName, rows, me, rankingsPath }: TopicBoardProps) {
  const t = useT()
  const openPlayer = useOpenPlayer()
  const entries = rows ?? []
  const [first, second, third, ...rest] = entries
  const beyond = rankBeyond(entries, me)
  const podium = [first, second, third].filter((entry): entry is LeaderboardRowItem => entry !== undefined)

  return (
    <>
      <SectionHeader
        title={t('topic.top10')}
        action={
          <Button
            variant="plain"
            size="S"
            onPress={() => router.push({ pathname: rankingsPath, params: { topicId, topicName, backLabel: t('pending.topic') } })}
          >
            {t('topic.allRankings')}
          </Button>
        }
      />
      <Text variant="caption" color="muted">
        {t('topic.boardLegend')}
      </Text>
      {rows === undefined ? (
        <>
          <Skeleton shape="card" />
          <Skeleton shape="row" />
          <Skeleton shape="row" />
        </>
      ) : entries.length === 0 ? (
        <EmptyState icon={TrophyIcon} title={t('mobile.topic.nobodyMonth')} description={t('topic.boardEmptyText')} />
      ) : (
        <>
          <Podium
            players={podium.map((entry) => ({
              name: entry.player.pseudonym,
              src: playerAvatar(entry.player),
              value: formatNumber(entry.xp),
              premium: entry.player.premium,
              onPress: openPlayer(entry.player.playerId),
            }))}
          />
          {rest.length > 0 && (
            <ListGroup surface="surface">
              {rest.map((entry, index) => (
                <BoardRow key={entry.player.playerId} entry={entry} highlight={entry.player.playerId === me?.player.playerId} last={index === rest.length - 1 && !beyond} />
              ))}
              {beyond && <BeyondRow beyond={beyond} />}
            </ListGroup>
          )}
        </>
      )}
    </>
  )
}
