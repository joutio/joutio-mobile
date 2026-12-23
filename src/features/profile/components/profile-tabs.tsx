import { memo, useMemo } from 'react'
import { View } from 'react-native'
import {
  Button,
  ChartLineUpIcon,
  ClockCounterClockwiseIcon,
  CrownSimpleIcon,
  EmptyState,
  ListGroup,
  MatchRow,
  MedalIcon,
  OutcomeBar,
  ProgressBar,
  SectionHeader,
  Skeleton,
  Stat,
  Streak,
  TabList,
  TabScrollView,
  Text,
  TitleRow,
  tokens,
  TopicsDonut,
  useTheme,
  BadgeFamilyRow,
  useTabPageActive,
  type TierCode,
} from '@/design-system'
import type { MatchItem } from '@joutio/client/game'
import type { EquippedTitleItem, ProfileScreen, TitleItem } from '@joutio/client/player'
import { useWearTitle } from '@/features/topic/hooks/use-topic'
import { dayLabel, formatNumber } from '@/features/topic/lib/format'
import { router } from '@/shared/navigation/router'
import { finishedMatches, groupByDay, matchOutcome, matchScore, openMatchResult } from '@/shared/utils/match'
import type { BadgeFamilySummary } from '../lib/badges'
import { rankProgress, titleLabel } from '../lib/format'
import { useLanguage, useT } from '@/lib/i18n'

const GUTTER = tokens.space[5]
const PAGE = { gap: tokens.space[6], paddingHorizontal: GUTTER, paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }

function Card({ children, padding = tokens.space[5] }: { children: React.ReactNode; padding?: number }) {
  const { colors, radius } = useTheme()
  return <View style={{ borderRadius: radius.lg, backgroundColor: colors.surface, padding }}>{children}</View>
}

function Loading() {
  return (
    <TabScrollView scrollEnabled={false} contentContainerStyle={PAGE}>
      <Skeleton shape="card" />
      <Skeleton shape="card" />
    </TabScrollView>
  )
}

// ─── Statistiques ───

export interface StatsTabProps {
  streak: { count: number; hint: string; week: import('@/design-system').StreakDay[] } | undefined
  tier: TierCode | undefined
  rating: number
  wins: number
  draws: number
  losses: number
  /** Les sujets les plus joués et les duels des autres réunis. */
  topics: ProfileScreen['statistics']['topics']
  onStreak: () => void
  onRanks: () => void
  onPlayed: () => void
}

export function StatsTab({ streak, tier, rating, wins, draws, losses, topics, onStreak, onRanks, onPlayed }: StatsTabProps) {
  const t = useT()
  // Onglet affiché : le donut se dessine à son arrivée.
  const active = useTabPageActive()
  const played = wins + draws + losses
  const rank = tier ? rankProgress(tier, rating) : undefined
  const { categoryColor } = useTheme()
  // Référence stable : le donut est mémorisé et ne se redessine pas à chaque rendu de l'onglet.
  // Un sujet disparu rejoint « Autres ».
  const donut = useMemo(
    () =>
      topics.segments.flatMap(({ topic, topicId, games }) =>
        topic && games > 0 ? [{ key: topicId, label: topic.name, value: games, color: categoryColor(topic.category) }] : [],
      ),
    [topics, categoryColor],
  )
  const otherGames = topics.otherGames + topics.segments.reduce((sum, segment) => sum + (segment.topic ? 0 : segment.games), 0)
  return (
    <TabScrollView contentContainerStyle={PAGE}>
      <View style={{ gap: tokens.space[4] }}>
        <SectionHeader
          title={t('profile.streak')}
          action={
            <Button variant="plain" size="S" onPress={onStreak}>
              {t('profile.calendar')}
            </Button>
          }
        />
        <Card>{streak ? <Streak count={streak.count} hint={streak.hint} week={streak.week} /> : <Skeleton shape="row" />}</Card>
      </View>
      {played === 0 ? (
        <EmptyState icon={ChartLineUpIcon} title={t('profile.noStatsTitle')} description={t('profile.noStatsText')} />
      ) : (
        <>
          <View style={{ gap: tokens.space[4] }}>
            <SectionHeader
              title={t('titles.rank')}
              action={
                <Button variant="plain" size="S" onPress={onRanks}>
                  {t('titles.allRanks')}
                </Button>
              }
            />
            <Card>
              {rank && tier && (
                <View style={{ gap: tokens.space[3] }}>
                  <ProgressBar value={rank.progress} label={rank.label} tone={tier} />
                  <Text variant="caption" color="muted">
                    {rank.next}
                  </Text>
                </View>
              )}
            </Card>
          </View>
          <View style={{ gap: tokens.space[4] }}>
            <SectionHeader title={t('profile.outcomes')} />
            {/* Toujours les trois blocs, puis la barre de ratio (décision du 2026-11-06). */}
            <View style={{ flexDirection: 'row', gap: tokens.space[3] }}>
              <Stat label={t('profile.wins')} value={formatNumber(wins)} tone="up" compact />
              <Stat label={draws > 1 ? t('profile.draws') : t('profile.draw')} value={formatNumber(draws)} compact />
              <Stat label={t('profile.losses')} value={formatNumber(losses)} tone="down" compact />
            </View>
            <Card>
              <OutcomeBar wins={wins} draws={draws} losses={losses} />
            </Card>
          </View>
          {donut.length + otherGames > 0 && (
            <View style={{ gap: tokens.space[4] }}>
              <SectionHeader
                title={t('profile.playedTopics')}
                action={
                  <Button variant="plain" size="S" onPress={onPlayed}>
                    {t('home.seeAll')}
                  </Button>
                }
              />
              <Card padding={tokens.space[3]}>
                <TopicsDonut label={t('profile.playedTopics')} data={donut} otherValue={otherGames} play={active} />
              </Card>
            </View>
          )}
        </>
      )}
    </TabScrollView>
  )
}

// ─── Badges ───

export interface BadgesTabProps {
  /** `undefined` : l'écran se charge. */
  families: readonly BadgeFamilySummary[] | undefined
  summary: string | undefined
  onOpen: (family: BadgeFamilySummary) => void
}

export function BadgesTab({ families, summary, onOpen }: BadgesTabProps) {
  const t = useT()
  if (!families) return <Loading />
  const earned = families.some((family) => family.earned > 0 || family.progress > 0)
  if (!earned)
    return (
      <TabScrollView contentContainerStyle={PAGE}>
        <EmptyState icon={MedalIcon} title={t('profile.noBadgesTitle')} description={t('profile.noBadgesText')} />
      </TabScrollView>
    )
  // Virtualisée : chaque famille porte jusqu'à sept médailles, les monter toutes d'un coup figeait le balayage.
  return (
    <TabList
      data={families}
      keyExtractor={(family) => family.family}
      renderItem={({ item }) => <BadgeRow family={item} onOpen={onOpen} />}
      contentContainerStyle={{ ...PAGE, gap: tokens.space[4] }}
      initialNumToRender={FAMILIES_ON_SCREEN}
      maxToRenderPerBatch={FAMILIES_ON_SCREEN}
      windowSize={5}
      ListHeaderComponent={
        summary ? (
          <Text variant="caption" color="muted">
            {summary}
          </Text>
        ) : undefined
      }
    />
  )
}

/** Familles visibles à l'ouverture de l'onglet. */
const FAMILIES_ON_SCREEN = 3

const BadgeRow = memo(function BadgeRow({ family, onOpen }: { family: BadgeFamilySummary; onOpen: (family: BadgeFamilySummary) => void }) {
  return (
    <BadgeFamilyRow
      name={family.name}
      icon={family.icon}
      remaining={family.remaining}
      feats={family.feats}
      earned={family.earned}
      progress={family.progress}
      onPress={() => onOpen(family)}
    />
  )
})

// ─── Titres ───

export interface TitlesTabProps {
  /** Les 5 derniers titres débloqués ; `undefined` : l'écran se charge. */
  titles: readonly TitleItem[] | undefined
  equipped: EquippedTitleItem | null
  onAll: () => void
}

const sameTitle = (a: { topicId: string; tier: string }, b: { topicId: string; tier: string } | null) =>
  b !== null && a.topicId === b.topicId && a.tier === b.tier

/** Les 5 derniers titres débloqués (`ProfileScreen.recentTitles`), groupés par date de déblocage (`profil.md` § 2). */
export function TitlesTab({ titles, equipped, onAll }: TitlesTabProps) {
  const t = useT()
  const language = useLanguage()
  const wear = useWearTitle()
  if (!titles) return <Loading />
  if (titles.length === 0)
    return (
      <TabScrollView contentContainerStyle={PAGE}>
        <EmptyState icon={CrownSimpleIcon} title={t('profile.noTitlesTitle')} description={t('profile.noTitlesText')} />
      </TabScrollView>
    )
  const groups = groupByDay(
    titles,
    (title) => title.unlockedAt,
    (date) => dayLabel(date),
  )
  return (
    <TabScrollView contentContainerStyle={{ ...PAGE, gap: tokens.space[4] }}>
      <SectionHeader
        title={t('profile.lastTitles')}
        action={
          <Button variant="plain" size="S" onPress={onAll}>
            {t('home.seeAll')}
          </Button>
        }
      />
      {groups.map((group) => (
        <View key={group.day} style={{ gap: tokens.space[3] }}>
          <Text variant="caption" weight="600" color="muted">
            {group.day}
          </Text>
          <ListGroup surface="surface">
            {group.items.map((title, index) => {
              const worn = sameTitle(title, equipped)
              return (
                <TitleRow
                  key={`${title.topicId}:${title.tier}`}
                  tier={title.tier}
                  title={titleLabel(title, language)}
                  topic={title.topic?.name}
                  worn={worn}
                  wearing={sameTitle(title, wear.wearing)}
                  disabled={wear.isPending}
                  onWear={() => wear.mutate(worn ? null : { topicId: title.topicId, tier: title.tier })}
                  last={index === group.items.length - 1}
                />
              )
            })}
          </ListGroup>
        </View>
      ))}
    </TabScrollView>
  )
}

// ─── Historique ───

export interface HistoryTabProps {
  /** Les 10 dernières parties ; `undefined` : l'écran se charge. */
  games: readonly MatchItem[] | undefined
}

export function HistoryTab({ games }: HistoryTabProps) {
  const t = useT()
  if (!games) return <Loading />
  const finished = finishedMatches(games)
  if (finished.length === 0)
    return (
      <TabScrollView contentContainerStyle={PAGE}>
        <EmptyState icon={ClockCounterClockwiseIcon} title={t('history.empty')} description={t('history.emptyText')} />
      </TabScrollView>
    )
  const groups = groupByDay(
    finished,
    (game) => game.playedAt,
    (date) => dayLabel(date),
  )
  return (
    <TabScrollView contentContainerStyle={{ ...PAGE, gap: tokens.space[4] }}>
      <SectionHeader
        title={t('topic.lastGames')}
        action={
          <Button variant="plain" size="S" onPress={() => router.push({ pathname: '/profile/history', params: { backLabel: t('nav.profile') } })}>
            {t('home.seeAll')}
          </Button>
        }
      />
      {groups.map((group) => (
        <View key={group.day} style={{ gap: tokens.space[3] }}>
          <Text variant="caption" weight="600" color="muted">
            {group.day}
          </Text>
          <ListGroup surface="surface">
            {group.items.map((game, index) => (
              <MatchRow
                key={game.gameId}
                topic={game.topic?.name ?? t('common.topicGone')}
                category={game.topic?.category ?? 'GENERAL'}
                pictogram={game.topic?.pictogramUrl ?? undefined}
                image={game.topic?.bannerUrl ?? undefined}
                sub={game.opponentType === 'BOT' ? t('room.training') : (game.opponent?.pseudonym ?? t('topic.opponent'))}
                outcome={matchOutcome(game) ?? 'draw'}
                score={matchScore(game)}
                bot={game.opponentType === 'BOT'}
                last={index === group.items.length - 1}
                onPress={() => openMatchResult(game.gameId)}
              />
            ))}
          </ListGroup>
        </View>
      ))}
    </TabScrollView>
  )
}
