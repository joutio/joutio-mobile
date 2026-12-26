import { router } from '@/shared/navigation/router'
import { Button, EmptyState, ListGroup, Podium, PlayerRow, SectionHeader, Skeleton, TabScrollView, Text, tokens, TrophyIcon } from '@/design-system'
import type { LeaderboardRowItem } from '@joutio/client/topics'
import { useOpenPlayer } from '@/features/me'
import { formatNumber } from '../lib/format'
import { playerAvatar } from '@/shared/utils/avatar'
import { t, useT } from '@/lib/i18n'

/** Rang à partir duquel la ligne du joueur passe en barre fixe (hors du top 10). */
export const BOARD_TOP = 10

/** Ligne du joueur connecté, en barre fixe au-dessus de la barre d'onglets. */
export function MyBoardRow({
  entry,
  sub = t('topic.totalXp', { xp: formatNumber(entry.xp) }),
  trail = formatNumber(entry.xp),
}: {
  entry: LeaderboardRowItem
  sub?: string
  trail?: string
}) {
  const openPlayer = useOpenPlayer()
  return (
    <PlayerRow
      highlight
      last
      rank={entry.rank}
      name={entry.player.pseudonym}
      premium={entry.player.premium}
      onPress={openPlayer(entry.player.playerId)}
      src={playerAvatar(entry.player)}
      sub={sub}
      trail={trail}
    />
  )
}

/** Onglet Classement : Top 10 depuis toujours (`TopicScreen.leaderboard`), podium puis rangs 4 à 10. */
export function BoardTab({
  topicId,
  topicName,
  rows,
  me,
  rankingsPath,
  bottomInset,
}: {
  topicId: string
  topicName: string
  /** `undefined` : l'écran se charge. */
  rows: readonly LeaderboardRowItem[] | undefined
  me: LeaderboardRowItem | null
  rankingsPath: '/home/rankings' | '/topics/rankings' | '/profile/rankings' | '/social/rankings'
  bottomInset: number
}) {
  const t = useT()
  const openPlayer = useOpenPlayer()
  const entries = rows ?? []
  const [first, second, third, ...rest] = entries
  const podium = [first, second, third].filter((entry): entry is LeaderboardRowItem => entry !== undefined)

  return (
    <TabScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        flexGrow: 1,
        gap: tokens.space[4],
        paddingHorizontal: tokens.space[5],
        paddingTop: tokens.space[2],
        paddingBottom: tokens.space[7] + bottomInset,
      }}
    >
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
                <PlayerRow
                  key={entry.player.playerId}
                  rank={entry.rank}
                  name={entry.player.pseudonym}
                  premium={entry.player.premium}
                  onPress={openPlayer(entry.player.playerId)}
                  src={playerAvatar(entry.player)}
                  trail={formatNumber(entry.xp)}
                  highlight={entry.player.playerId === me?.player.playerId}
                  last={index === rest.length - 1}
                />
              ))}
            </ListGroup>
          )}
        </>
      )}
    </TabScrollView>
  )
}
