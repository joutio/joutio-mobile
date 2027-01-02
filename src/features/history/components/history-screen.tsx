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
  ListGroup,
  ListSummary,
  LoadMoreScrollView,
  MatchRow,
  Screen,
  Skeleton,
  MagnifyingGlassIcon,
  SwordIcon,
  Text,
  tokens,
  WarningCircleIcon,
} from '@/design-system'
import { dayLabel, formatNumber } from '@/features/topic/lib/format'
import { contentOfPages } from '@joutio/client/core'
import type { MatchItem } from '@joutio/client/game'
import { useHistoryScreen, playerName } from '@joutio/client/player'
import { DEFAULT_HISTORY_FILTERS, HistoryFiltersSheet, HISTORY_SORTS, type HistoryFilterState } from './history-filters-sheet'
import { feedFooterProps, pagedQuery } from '@/shared/utils/paging'
import { finishedMatches, groupByDay, matchOutcome, matchScore, openMatchResult } from '@/shared/utils/match'
import { useDebounced } from '@/shared/hooks/use-debounced'
import { useRefreshActive } from '@/shared/hooks/use-refresh-active'
import { t, useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'

const GUTTER = tokens.space[5]

/** Filtres posés par l'écran d'origine (sujet, adversaire) ; leurs noms s'affichent avant la lecture. */
export interface HistoryRouteParams {
  topicId?: string
  topicName?: string
  opponentId?: string
  opponentName?: string
  backLabel?: string
  [key: string]: string | undefined
}

const countLabel = (count: number) => t(count > 1 ? 'history.countMany' : 'history.countOne', { count: formatNumber(count) })

function Loading() {
  return (
    <View style={{ flex: 1, gap: tokens.space[3], paddingHorizontal: GUTTER, paddingTop: tokens.space[2] }}>
      <Skeleton width={120} />
      <Skeleton shape="row" />
      <Skeleton shape="row" />
      <Skeleton shape="row" />
      <Skeleton shape="row" />
    </View>
  )
}

type DayGroup = { day: string; items: MatchItem[] }

/**
 * Toutes mes parties (`historique.md`, `HistoryScreen`) : recherche d'un sujet ou d'un adversaire dans la barre, filtres type/résultat/tri, pagination de 20 parties,
 * groupement par jour ; filtrées sur un sujet ou un adversaire selon l'écran d'origine.
 */
export function HistoryScreen() {
  const t = useT()
  const params = useLocalSearchParams<HistoryRouteParams>()
  const [filterState, setFilterState] = useState<HistoryFilterState>(DEFAULT_HISTORY_FILTERS)
  const [typed, setTyped] = useState('')
  const q = useDebounced(typed.trim())
  const [sheetOpen, setSheetOpen] = useState(false)
  const listRef = useRef<FlashListRef<DayGroup>>(null)

  const filters = useMemo(
    () => ({ ...filterState, ...(q && { q }), topicId: params.topicId, opponentId: params.opponentId }),
    [filterState, q, params.topicId, params.opponentId],
  )
  const list = useHistoryScreen(filters)
  const pageRefresh = useRefreshActive(list)
  const active = Number(filterState.opponentType !== undefined) + Number(filterState.outcome !== undefined)

  const games = useMemo(() => finishedMatches(contentOfPages(list.data?.pages, (page) => page.matches)), [list.data])
  const groups = useMemo<DayGroup[]>(
    () =>
      groupByDay(
        games,
        (game) => game.playedAt,
        (date) => dayLabel(date),
      ),
    [games],
  )

  const first = list.data?.pages[0]
  const failed = list.isError && !list.isFetchNextPageError
  const count = failed ? 0 : (first?.matches.totalElements ?? 0)
  // Sans aucune partie, il n'y a rien à chercher ni à filtrer ; la page d'une recherche effacée ne le dit pas encore.
  const none = list.isSuccess && !list.isPlaceholderData && typed === '' && q === '' && active === 0 && count === 0
  const reset = () => setFilterState(DEFAULT_HISTORY_FILTERS)
  const change = (patch: Partial<HistoryFilterState>) => setFilterState((current) => ({ ...current, ...patch }))

  // Comme Sujets : un changement ramène en haut tout de suite, puis à l'arrivée des nouveaux résultats.
  const backToTop = useRef(false)
  useEffect(() => {
    backToTop.current = true
    listRef.current?.scrollToOffset({ offset: 0, animated: false })
  }, [filters])
  useEffect(() => {
    if (!backToTop.current || list.isPlaceholderData || list.isPending) return
    backToTop.current = false
    listRef.current?.scrollToOffset({ offset: 0, animated: false })
  }, [list.data, list.isPlaceholderData, list.isPending])

  const empty = !list.isPending && games.length === 0
  // Fiche joueur : le sous-titre est l'adversaire ; fiche sujet : le sujet (l'écran les nomme, le paramètre en attendant).
  // Depuis le Profil (ni sujet ni adversaire) : toutes les parties, sans sous-titre.
  const subtitle = params.opponentId
    ? (first?.opponent?.pseudonym ?? params.opponentName)
    : params.topicId
      ? (first?.topic?.name ?? params.topicName)
      : undefined
  const backLabel = params.backLabel ?? (params.opponentId ? t('history.backPlayer') : t('pending.topic'))

  const summary = (
    <ListSummary
      style={{ paddingHorizontal: GUTTER, paddingBottom: tokens.space[2] }}
      count={countLabel(count)}
      sort={HISTORY_SORTS().find((option) => option.value === filterState.sort)?.label ?? ''}
      filters={active}
      onSort={() => setSheetOpen(true)}
    />
  )

  return (
    <Screen
      scroll={false}
      title={t('pending.games')}
      subtitle={subtitle}
      back={backLabel}
      onBack={() => router.back()}
      search={
        none
          ? undefined
          : {
              value: typed,
              onChange: setTyped,
              placeholder: t(params.topicId ? 'history.searchOpponent' : params.opponentId ? 'history.searchTopic' : 'history.search'),
              label: t('history.searchLabel'),
              filter: { label: t('workshop.sortAndFilter'), badge: active, onPress: () => setSheetOpen(true) },
            }
      }
      overlay={
        <HistoryFiltersSheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          filters={filterState}
          onChange={change}
          onReset={reset}
          hideType={Boolean(params.opponentId)}
          count={count}
        />
      }
      contentStyle={{ flex: 1 }}
    >
      {/* La liste réserve la place du grand titre dans son en-tête ; les autres états ici. */}
      {(list.isPending || failed || empty) && <LargeTitleSpacer />}
      {empty && !failed && !none && summary}
      {list.isPending ? (
        <Loading />
      ) : failed ? (
        <View style={{ flex: 1, justifyContent: 'center', padding: GUTTER }}>
          <EmptyState
            icon={WarningCircleIcon}
            title={t('topic.gamesError')}
            description={errorText(list.error)}
            action={
              <Button loading={list.isRefetching} onPress={() => void list.refetch()}>
                {t('callback.retry')}
              </Button>
            }
          />
        </View>
      ) : empty ? (
        <View style={{ flex: 1, justifyContent: 'center', padding: GUTTER }}>
          <EmptyState
            icon={none ? SwordIcon : MagnifyingGlassIcon}
            title={t(none ? 'history.emptyTopic' : 'history.notFound')}
            description={t(none ? 'topic.noGamesText' : 'history.notFoundText')}
            action={
              none ? undefined : (
                <Button
                  onPress={() => {
                    reset()
                    setTyped('')
                  }}
                >
                  {t('topics.reset')}
                </Button>
              )
            }
          />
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
                data={groups}
                keyExtractor={(group) => group.day}
                showsVerticalScrollIndicator={false}
                keyboardDismissMode="on-drag"
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingTop: tokens.space[3], paddingBottom: tokens.space[7] }}
                ListHeaderComponent={
                  <>
                    <LargeTitleSpacer />
                    {summary}
                  </>
                }
                ListFooterComponent={
                  <FeedFooter style={{ marginHorizontal: GUTTER }} {...feedFooterProps(pagedQuery(list, (page) => page.matches))} endLabel={t('history.end')} />
                }
                renderItem={({ item: group }) => (
                  <View style={{ gap: tokens.space[3], paddingHorizontal: GUTTER, paddingBottom: tokens.space[4] }}>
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
                          sub={game.opponentType === 'BOT' ? t('room.training') : game.opponent ? playerName(game.opponent, t) : t('topic.opponent')}
                          outcome={matchOutcome(game) ?? 'draw'}
                          score={matchScore(game)}
                          bot={game.opponentType === 'BOT'}
                          last={index === group.items.length - 1}
                          onPress={() => openMatchResult(game.gameId)}
                        />
                      ))}
                    </ListGroup>
                  </View>
                )}
              />
            </DragToLoadMore>
          )}
        </PullToRefresh>
      )}
    </Screen>
  )
}
