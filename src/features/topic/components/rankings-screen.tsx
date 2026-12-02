import { countryName } from '@joutio/client/core/geo'
import { FlashList, type FlashListRef } from '@shopify/flash-list'
import { useLocalSearchParams } from 'expo-router'
import { router } from '@/shared/navigation/router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { View } from 'react-native'
import {
  Button,
  DragToLoadMore,
  EmptyState,
  FeedFooter,
  IconButton,
  LoadMoreScrollView,
  MobileTopBar,
  Podium,
  PlayerRow,
  Screen,
  Skeleton,
  SlidersHorizontalIcon,
  Text,
  tokens,
  TrophyIcon,
  useTheme,
  WarningCircleIcon,
  tabBarScrollInsets,
  useTabBarInset,
} from '@/design-system'
import { useMe } from '@joutio/client/me'
import { usePlayerIdentity } from '@/features/me'
import { tierOf } from '@/shared/utils/tier'
import { type LeaderboardEntryView, DEFAULT_RANKING_FILTERS, type RankingFilters } from '@joutio/client/topics'
import { useTopicLeaderboardPage } from '../hooks/use-topic'
import { formatNumber, monthlyLegend } from '../lib/format'
import { boardSub, MyBoardRow } from './board-tab'
import { RankingsFiltersSheet } from './rankings-filters-sheet'
import { userAvatar } from '@/shared/utils/avatar'
import { feedFooterProps, pagedQuery } from '@/shared/utils/paging'
import { useRefreshActive } from '@/shared/hooks/use-refresh-active'
import { currentLanguage, formatDate, useLanguage, useT } from '@/lib/i18n'
import { useSessionUserId } from '@/features/auth'

type RankingFilterState = Pick<RankingFilters, 'period' | 'scope'>

const GUTTER = tokens.space[5]

export interface RankingsRouteParams {
  topicId: string
  topicName?: string
  backLabel?: string
  [key: string]: string | undefined
}

function Loading() {
  return (
    <View style={{ flex: 1, gap: tokens.space[3], paddingHorizontal: GUTTER, paddingTop: tokens.space[2] }}>
      <Skeleton shape="card" />
      <Skeleton shape="row" />
      <Skeleton shape="row" />
      <Skeleton shape="row" />
    </View>
  )
}

/** Page complète des classements d'un sujet (`classements.md`) : podium, pagination de 20, filtres période/portée. */
export function RankingsScreen() {
  const t = useT()
  const language = useLanguage()
  const identity = usePlayerIdentity()
  // Fin de liste au-dessus de la tab bar native iOS (`useTabBarInset`).
  const tabInset = useTabBarInset()
  const params = useLocalSearchParams<RankingsRouteParams>()
  const topicId = params.topicId
  const me = useMe(useSessionUserId())
  const { colors, radius } = useTheme()
  const [filterState, setFilterState] = useState<RankingFilterState>(DEFAULT_RANKING_FILTERS)
  const [sheetOpen, setSheetOpen] = useState(false)
  const listRef = useRef<FlashListRef<LeaderboardEntryView>>(null)
  const month = useMemo(() => new Date().toISOString().slice(0, 7), [])

  const filters = useMemo(() => ({ ...filterState, month }), [filterState, month])
  const list = useTopicLeaderboardPage(topicId, filters, Boolean(topicId))
  const pageRefresh = useRefreshActive(list)
  const active = filterState.period !== DEFAULT_RANKING_FILTERS.period || filterState.scope !== DEFAULT_RANKING_FILTERS.scope
  const hasCountry = Boolean(me.data?.country)

  const entries = useMemo(() => {
    const seen = new Set<string>()
    return (list.data?.pages.flatMap((page) => page.entries.content) ?? []).filter((entry) => {
      if (seen.has(entry.userId)) return false
      seen.add(entry.userId)
      return true
    })
  }, [list.data])
  const meEntry = list.data?.pages[0]?.me ?? null
  const podium = entries.slice(0, 3)
  const rest = entries.slice(3)
  const showMeBar = Boolean(meEntry && !entries.some((entry) => entry.userId === meEntry.userId))
  const scoreOf = (entry: LeaderboardEntryView) => (filterState.period === 'MONTHLY' ? entry.monthlyXp : entry.totalXp)
  const scopeLabel =
    filterState.scope === 'WORLD'
      ? t('mobile.rankings.world')
      : filterState.scope === 'FOLLOWING'
        ? t('home.followed')
        : me.data?.country
          ? countryName(me.data.country, currentLanguage())
          : ''
  const legend =
    filterState.period === 'MONTHLY' && filterState.scope === 'WORLD'
      ? monthlyLegend()
      : filterState.period === 'MONTHLY'
        ? t('rankings.monthlyScope', { month: formatDate(new Date(), language, { month: 'long' }), scope: scopeLabel })
        : t('rankings.cumulative', { scope: scopeLabel })
  const reset = () => setFilterState(DEFAULT_RANKING_FILTERS)
  const change = (patch: Partial<RankingFilterState>) => setFilterState((current) => ({ ...current, ...patch }))

  // Un filtre change la première page : on revient en haut pendant que l'ancienne liste reste affichée.
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false })
  }, [filters])

  return (
    <Screen
      inTabs
      scroll={false}
      header={
        <MobileTopBar
          variant="inline"
          back={params.backLabel ?? t('pending.topic')}
          onBack={() => router.back()}
          title={t('topic.allRankings')}
          subtitle={params.topicName}
          right={
            <IconButton
              icon={SlidersHorizontalIcon}
              label={t('titles.filter')}
              variant="gray"
              tone="neutral"
              badge={active ? 'dot' : undefined}
              onPress={() => setSheetOpen(true)}
            />
          }
        />
      }
      overlay={
        <RankingsFiltersSheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          filters={filterState}
          onChange={change}
          onReset={reset}
          hasCountry={hasCountry}
        />
      }
      bottomBar={
        showMeBar && meEntry ? (
          <MyBoardRow
            entry={meEntry}
            sub={
              filterState.period === 'MONTHLY'
                ? t('mobile.rankings.xpMonth', { xp: formatNumber(meEntry.monthlyXp) })
                : t('topic.totalXp', { xp: formatNumber(meEntry.totalXp) })
            }
            trail={formatNumber(scoreOf(meEntry))}
          />
        ) : undefined
      }
      contentStyle={{ flex: 1 }}
    >
      {list.isPending && !list.data ? (
        <Loading />
      ) : list.isError && !list.isFetchNextPageError ? (
        <View style={{ flex: 1, justifyContent: 'center', padding: GUTTER }}>
          <EmptyState
            icon={WarningCircleIcon}
            title={t('topic.boardError')}
            description={t('home.errorText')}
            action={
              <Button style={{ alignSelf: 'center' }} loading={list.isRefetching} onPress={() => void list.refetch()}>
                {t('callback.retry')}
              </Button>
            }
          />
        </View>
      ) : entries.length === 0 ? (
        <View style={{ flex: 1, justifyContent: 'center', gap: tokens.space[4], padding: GUTTER }}>
          <Text variant="caption" color="muted" align="center">
            {legend}
          </Text>
          <EmptyState icon={TrophyIcon} title={t('mobile.rankings.noneForPeriod')} description={t('mobile.rankings.noneForPeriodText')} />
        </View>
      ) : (
        <DragToLoadMore
          enabled={Boolean(list.hasNextPage) && !list.isFetchNextPageError}
          loading={list.isFetchingNextPage}
          onLoadMore={() => list.fetchNextPage()}
        >
          <FlashList
            refreshing={pageRefresh.refreshing}
            onRefresh={pageRefresh.onRefresh}
            ref={listRef}
            renderScrollComponent={LoadMoreScrollView}
            maintainVisibleContentPosition={{ disabled: true }}
            style={{ flex: 1 }}
            data={rest}
            keyExtractor={(entry) => entry.userId}
            showsVerticalScrollIndicator={false}
            {...tabBarScrollInsets(tabInset)}
            contentContainerStyle={{ paddingTop: tokens.space[3], paddingBottom: tokens.space[7] }}
            ListHeaderComponent={
              <View style={{ gap: tokens.space[4], paddingHorizontal: GUTTER, paddingBottom: tokens.space[3] }}>
                <Text variant="caption" color="muted">
                  {legend}
                </Text>
                {podium.length > 0 && (
                  <Podium
                    players={podium.map((entry) => ({
                      name: entry.pseudonym,
                      src: userAvatar(entry),
                      tier: tierOf(entry.rating),
                      value: formatNumber(scoreOf(entry)),
                      premium: identity.premium(entry),
                      onPress: identity.open(entry.userId),
                    }))}
                  />
                )}
              </View>
            }
            ListFooterComponent={<FeedFooter style={{ marginHorizontal: GUTTER }} {...feedFooterProps(pagedQuery(list))} endLabel={t('board.end')} />}
            renderItem={({ item: entry, index }) => {
              const first = index === 0
              const last = index === rest.length - 1
              return (
                <View
                  style={{
                    marginHorizontal: GUTTER,
                    backgroundColor: colors.surface,
                    borderTopLeftRadius: first ? radius.lg : 0,
                    borderTopRightRadius: first ? radius.lg : 0,
                    borderBottomLeftRadius: last ? radius.lg : 0,
                    borderBottomRightRadius: last ? radius.lg : 0,
                    overflow: 'hidden',
                  }}
                >
                  <PlayerRow
                    rank={entry.rank}
                    name={entry.pseudonym}
                    premium={identity.premium(entry)}
                    onPress={identity.open(entry.userId)}
                    chevron
                    src={userAvatar(entry)}
                    tier={tierOf(entry.rating)}
                    sub={boardSub(entry)}
                    trail={formatNumber(scoreOf(entry))}
                    highlight={entry.userId === meEntry?.userId}
                    last={last}
                  />
                </View>
              )
            }}
          />
        </DragToLoadMore>
      )}
    </Screen>
  )
}
