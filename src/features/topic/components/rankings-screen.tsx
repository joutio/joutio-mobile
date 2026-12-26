import { countryName } from '@joutio/client/core/geo'
import { FlashList, type FlashListRef } from '@shopify/flash-list'
import { useLocalSearchParams } from 'expo-router'
import { router } from '@/shared/navigation/router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { View } from 'react-native'
import {
  PullToRefresh,
  Button,
  DragToLoadMore,
  EmptyState,
  LargeTitleSpacer,
  FeedFooter,
  IconButton,
  LoadMoreScrollView,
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
} from '@/design-system'
import { contentOfPages } from '@joutio/client/core'
import { useLeaderboardScreen, type LeaderboardRowItem } from '@joutio/client/topics'
import { useOpenPlayer } from '@/features/me'
import { formatNumber, monthlyLegend, monthName } from '../lib/format'
import { MyBoardRow } from './board-tab'
import { RankingsFiltersSheet, type RankingFilterState } from './rankings-filters-sheet'
import { playerAvatar } from '@/shared/utils/avatar'
import { feedFooterProps, pagedQuery } from '@/shared/utils/paging'
import { useRefreshActive } from '@/shared/hooks/use-refresh-active'
import { currentLanguage, useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'

/** Depuis toujours, monde entier : le classement par défaut. */
const DEFAULT_FILTERS: RankingFilterState = { period: 'ALL_TIME', scope: 'WORLD' }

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

/**
 * Page complète des classements d'un sujet (`classements.md`) : podium, pagination de 20, filtres période/portée. Le
 * mois d'un classement mensuel est celui du serveur (UTC).
 */
export function RankingsScreen() {
  const t = useT()
  const openPlayer = useOpenPlayer()
  const params = useLocalSearchParams<RankingsRouteParams>()
  const topicId = params.topicId
  const { colors, radius } = useTheme()
  const [filters, setFilters] = useState<RankingFilterState>(DEFAULT_FILTERS)
  const [sheetOpen, setSheetOpen] = useState(false)
  const listRef = useRef<FlashListRef<LeaderboardRowItem>>(null)

  const list = useLeaderboardScreen(topicId, filters)
  const pageRefresh = useRefreshActive(list)
  const active = filters.period !== DEFAULT_FILTERS.period || filters.scope !== DEFAULT_FILTERS.scope
  const screen = list.data?.pages[0]
  const country = screen?.country ?? null

  // Un rang à égalité peut renvoyer un même joueur sur deux pages : une seule ligne par joueur.
  const entries = useMemo(() => {
    const seen = new Set<string>()
    return contentOfPages(list.data?.pages, (page) => page.rows).filter((entry) => {
      if (seen.has(entry.player.playerId)) return false
      seen.add(entry.player.playerId)
      return true
    })
  }, [list.data])
  const meEntry = screen?.me ?? null
  const podium = entries.slice(0, 3)
  const rest = entries.slice(3)
  const showMeBar = Boolean(meEntry && !entries.some((entry) => entry.player.playerId === meEntry.player.playerId))
  const scopeLabel =
    filters.scope === 'WORLD'
      ? t('mobile.rankings.world')
      : filters.scope === 'FOLLOWING'
        ? t('home.followed')
        : country
          ? countryName(country, currentLanguage())
          : ''
  const month = screen?.month ?? null
  const legend =
    month === null
      ? t('rankings.cumulative', { scope: scopeLabel })
      : filters.scope === 'WORLD'
        ? monthlyLegend(month)
        : t('rankings.monthlyScope', { month: monthName(month), scope: scopeLabel })
  const reset = () => setFilters(DEFAULT_FILTERS)
  const change = (patch: Partial<RankingFilterState>) => setFilters((current) => ({ ...current, ...patch }))

  // Un filtre change la première page : on revient en haut pendant que l'ancienne liste reste affichée.
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false })
  }, [filters])

  return (
    <Screen
      scroll={false}
      largeTitle={{ title: t('topic.allRankings'), subtitle: params.topicName, back: params.backLabel ?? t('pending.topic'), onBack: () => router.back(), rightAction: (
<IconButton
              icon={SlidersHorizontalIcon}
              label={t('titles.filter')}
              variant="gray"
              tone="neutral"
              badge={active ? 'dot' : undefined}
              onPress={() => setSheetOpen(true)}
            />
) }}
      overlay={
        <RankingsFiltersSheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          filters={filters}
          onChange={change}
          onReset={reset}
          hasCountry={country !== null}
        />
      }
      bottomBar={
        showMeBar && meEntry ? (
          <MyBoardRow
            entry={meEntry}
            sub={
              filters.period === 'MONTHLY'
                ? t('mobile.rankings.xpMonth', { xp: formatNumber(meEntry.xp) })
                : t('topic.totalXp', { xp: formatNumber(meEntry.xp) })
            }
            trail={formatNumber(meEntry.xp)}
          />
        ) : undefined
      }
      contentStyle={{ flex: 1 }}
    >
      {/* La liste réserve la place du grand titre dans son en-tête ; les autres états ici. */}
      {((list.isPending && !list.data) || (list.isError && !list.isFetchNextPageError) || entries.length === 0) && <LargeTitleSpacer />}
      {list.isPending && !list.data ? (
        <Loading />
      ) : list.isError && !list.isFetchNextPageError ? (
        <View style={{ flex: 1, justifyContent: 'center', padding: GUTTER }}>
          <EmptyState
            icon={WarningCircleIcon}
            title={t('topic.boardError')}
            description={errorText(list.error)}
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
        <PullToRefresh onRefresh={pageRefresh.refresh}>
          {(pull) => (
            <DragToLoadMore
              enabled={Boolean(list.hasNextPage) && !list.isFetchNextPageError}
              loading={list.isFetchingNextPage}
              onLoadMore={() => list.fetchNextPage()}
            >
              <FlashList
                {...pull}
                ref={listRef}
                renderScrollComponent={LoadMoreScrollView}
                maintainVisibleContentPosition={{ disabled: true }}
                style={{ flex: 1 }}
                data={rest}
                keyExtractor={(entry) => entry.player.playerId}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingTop: tokens.space[3], paddingBottom: tokens.space[7] }}
                ListHeaderComponent={
                  <View style={{ gap: tokens.space[4], paddingHorizontal: GUTTER, paddingBottom: tokens.space[3] }}>
                    <View>
                      <LargeTitleSpacer />
                      <Text variant="caption" color="muted">
                        {legend}
                      </Text>
                    </View>
                    {podium.length > 0 && (
                      <Podium
                        players={podium.map((entry) => ({
                          name: entry.player.pseudonym,
                          src: playerAvatar(entry.player),
                          value: formatNumber(entry.xp),
                          premium: entry.player.premium,
                          onPress: openPlayer(entry.player.playerId),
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
                        name={entry.player.pseudonym}
                        premium={entry.player.premium}
                        onPress={openPlayer(entry.player.playerId)}
                        chevron
                        src={playerAvatar(entry.player)}
                        trail={formatNumber(entry.xp)}
                        highlight={entry.player.playerId === meEntry?.player.playerId}
                        last={last}
                      />
                    </View>
                  )
                }}
              />
            </DragToLoadMore>
          )}
        </PullToRefresh>
      )}
    </Screen>
  )
}
