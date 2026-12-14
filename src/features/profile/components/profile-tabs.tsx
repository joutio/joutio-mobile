import { router } from '@/shared/navigation/router'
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
  useTabActive,
  useTabRefresh,
  TitleRow,
  toCategoryCode,
  tokens,
  TopicsDonut,
  useTheme,
  WarningCircleIcon,
  BadgeFamilyRow,
  type MatchOutcome,
} from '@/design-system'
import { useMe } from '@joutio/client/me'
import { useMyTitles, useWearTitle } from '@/features/topic/hooks/use-topic'
import { dayLabel, formatNumber } from '@/features/topic/lib/format'
import { DEFAULT_HISTORY_FILTERS, useHistory, streakHint, weekOf, type GameHistoryItemView, type TitleView } from '@joutio/client/profile'
import type { GameOutcome } from '@joutio/client/game'
import { topicName } from '@/shared/utils/topic-name'
import { badgesSummary, familiesOf, type BadgeFamilySummary } from '../lib/badges'
import { rankProgress, titleLabel } from '../lib/format'
import { useLanguage, useT } from '@/lib/i18n'
import { tierOf } from '@/shared/utils/tier'
import { useMyActivity, useMyBadges, useMyTopics } from '../hooks/use-profile'
import { useSessionUserId } from '@/features/auth'

const GUTTER = tokens.space[5]
const PAGE = { gap: tokens.space[6], paddingHorizontal: GUTTER, paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }
const OUTCOMES: Partial<Record<GameOutcome, MatchOutcome>> = { WIN: 'win', LOSS: 'loss', DRAW: 'draw' }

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

function Failed({ title, onRetry, retrying }: { title: string; onRetry: () => void; retrying: boolean }) {
  const t = useT()
  return (
    <TabScrollView contentContainerStyle={PAGE}>
      <EmptyState
        icon={WarningCircleIcon}
        title={title}
        description={t('home.errorText')}
        action={
          <Button style={{ alignSelf: 'center' }} loading={retrying} onPress={onRetry}>
            {t('callback.retry')}
          </Button>
        }
      />
    </TabScrollView>
  )
}

// ─── Statistiques ───

/** Le donut se dessine à l'arrivée de l'onglet : seul ce composant suit l'état actif de la page. */
function ActiveTopicsDonut({ label, data }: { label: string; data: { key: string; label: string; value: number; color: string }[] }) {
  const active = useTabActive()
  return <TopicsDonut label={label} data={data} play={active} />
}

export const StatsTab = memo(function StatsTab({ onRanks }: { onRanks: () => void }) {
  const t = useT()
  const me = useMe(useSessionUserId())
  const activity = useMyActivity()
  const topics = useMyTopics()
  useTabRefresh('profile-stats', () => Promise.all([activity.refetch(), topics.refetch()]))
  const { categoryColor } = useTheme()
  // Référence stable : le donut est mémorisé et ne se redessine pas à chaque rendu de l'onglet.
  const donut = useMemo(
    () =>
      (topics.data ?? [])
        .filter((topic) => topic.games > 0)
        .map((topic) => ({ key: topic.topicId, label: topicName(topic.names), value: topic.games, color: categoryColor(toCategoryCode(topic.category)) })),
    [topics.data, categoryColor],
  )
  if (!me.data) return <Loading />
  const stats = me.data.stats
  const progression = me.data.progression
  const rating = progression?.rating ?? 0
  const tier = progression ? tierOf(progression.rating) : undefined
  const rank = tier ? rankProgress(tier, rating) : undefined
  const wins = stats?.wins ?? 0
  const draws = stats?.draws ?? 0
  const losses = stats?.losses ?? 0
  const played = wins + draws + losses
  const streak = activity.data
    ? { count: activity.data.currentStreak, hint: streakHint(activity.data, t, new Date()), week: weekOf(activity.data, new Date()) }
    : undefined
  return (
    <TabScrollView contentContainerStyle={PAGE}>
      <View style={{ gap: tokens.space[4] }}>
        <SectionHeader
          title={t('profile.streak')}
          action={
            <Button variant="plain" size="S" onPress={() => router.push('/profile/streak')}>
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
          {donut.length > 0 && (
            <View style={{ gap: tokens.space[4] }}>
              <SectionHeader
                title={t('profile.playedTopics')}
                action={
                  <Button variant="plain" size="S" onPress={() => router.push('/profile/played')}>
                    {t('home.seeAll')}
                  </Button>
                }
              />
              <Card padding={tokens.space[3]}>
                <ActiveTopicsDonut label={t('profile.playedTopics')} data={donut} />
              </Card>
            </View>
          )}
        </>
      )}
    </TabScrollView>
  )
})

// ─── Badges ───

export const BadgesTab = memo(function BadgesTab({ onOpen }: { onOpen: (family: BadgeFamilySummary) => void }) {
  const t = useT()
  const language = useLanguage()
  const badges = useMyBadges()
  useTabRefresh('profile-badges', () => badges.refetch())
  const families = useMemo(() => (badges.data ? familiesOf(badges.data, t, language) : undefined), [badges.data, t, language])
  const summary = badges.data ? badgesSummary(badges.data, t) : undefined
  if (badges.isPending) return <Loading />
  if (badges.isError && !families) return <Failed title={t('profile.badgesError')} onRetry={() => void badges.refetch()} retrying={badges.isRefetching} />
  const earned = (families ?? []).some((family) => family.earned > 0 || family.progress > 0)
  if (!families || !earned)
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
})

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

/** Les 5 derniers titres débloqués, groupés par date de déblocage (`profil.md` § 2). */
export const TitlesTab = memo(function TitlesTab() {
  const t = useT()
  const language = useLanguage()
  const titles = useMyTitles()
  const wear = useWearTitle()
  if (titles.isPending) return <Loading />
  if (titles.isError && !titles.data) return <Failed title={t('profile.titlesError')} onRetry={() => void titles.refetch()} retrying={titles.isRefetching} />
  const all = titles.data?.titles
  if (!all || all.length === 0)
    return (
      <TabScrollView contentContainerStyle={PAGE}>
        <EmptyState icon={CrownSimpleIcon} title={t('profile.noTitlesTitle')} description={t('profile.noTitlesText')} />
      </TabScrollView>
    )
  const recent = [...all].sort((a, b) => b.unlockedAt.localeCompare(a.unlockedAt)).slice(0, 5)
  const groups: { day: string; titles: TitleView[] }[] = []
  for (const title of recent) {
    const day = dayLabel(new Date(title.unlockedAt))
    const last = groups[groups.length - 1]
    if (last?.day === day) last.titles.push(title)
    else groups.push({ day, titles: [title] })
  }
  return (
    <TabScrollView contentContainerStyle={{ ...PAGE, gap: tokens.space[4] }}>
      <SectionHeader
        title={t('profile.lastTitles')}
        action={
          <Button variant="plain" size="S" onPress={() => router.push('/profile/titles')}>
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
            {group.titles.map((title, index) => (
              <TitleRow
                key={title.key}
                tier={title.tier}
                title={titleLabel(title, language)}
                topic={topicName(title.topic.names)}
                worn={titles.data?.equippedKey === title.key}
                wearing={wear.isPending && wear.variables === title.key}
                disabled={wear.isPending}
                onWear={() => wear.mutate(titles.data?.equippedKey === title.key ? null : title.key)}
                last={index === group.titles.length - 1}
              />
            ))}
          </ListGroup>
        </View>
      ))}
    </TabScrollView>
  )
})

// ─── Historique ───

export const HistoryTab = memo(function HistoryTab() {
  const t = useT()
  const userId = useSessionUserId() ?? ''
  const games = useHistory(userId || undefined, DEFAULT_HISTORY_FILTERS)
  useTabRefresh('profile-history', () => games.refetch())
  if (games.isPending) return <Loading />
  if (games.isError && !games.data) return <Failed title={t('topic.gamesError')} onRetry={() => void games.refetch()} retrying={games.isRefetching} />
  const finished = ((games.data?.pages ?? [])[0]?.content ?? []).filter((game) => OUTCOMES[game.outcome]).slice(0, 10)
  if (finished.length === 0)
    return (
      <TabScrollView contentContainerStyle={PAGE}>
        <EmptyState icon={ClockCounterClockwiseIcon} title={t('history.empty')} description={t('history.emptyText')} />
      </TabScrollView>
    )
  const groups: { day: string; games: GameHistoryItemView[] }[] = []
  for (const game of finished) {
    const day = dayLabel(new Date(game.playedAt))
    const last = groups[groups.length - 1]
    if (last?.day === day) last.games.push(game)
    else groups.push({ day, games: [game] })
  }
  return (
    <TabScrollView contentContainerStyle={{ ...PAGE, gap: tokens.space[4] }}>
      <SectionHeader
        title={t('topic.lastGames')}
        action={
          <Button variant="plain" size="S" onPress={() => router.push({ pathname: '/profile/history', params: { userId, backLabel: t('nav.profile') } })}>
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
            {group.games.map((game, index) => (
              <MatchRow
                key={game.gameId}
                topic={topicName(game.topic.names)}
                category={toCategoryCode(game.topic.category)}
                pictogram={game.topic.pictogramUrl ?? undefined}
                image={game.topic.imageUrl ?? undefined}
                sub={game.opponentType === 'BOT' ? t('room.training') : (game.opponent?.pseudonym ?? t('topic.opponent'))}
                outcome={OUTCOMES[game.outcome] ?? 'draw'}
                score={`${game.myScore} · ${game.opponentScore}`}
                bot={game.opponentType === 'BOT'}
                last={index === group.games.length - 1}
                onPress={() =>
                  router.push({
                    pathname: '/result/[gameId]',
                    params: { gameId: game.gameId, topicName: topicName(game.topic.names), topicId: game.topic.topicId, category: game.topic.category ?? '' },
                  })
                }
              />
            ))}
          </ListGroup>
        </View>
      ))}
    </TabScrollView>
  )
})
