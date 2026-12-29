import { contentOfPages } from '@joutio/client/core'
import {
  MODERATION_PLAYER_SORTS,
  moderationPlayerFilterCount,
  moderationPlayerQuery,
  moderationPlayerSummary,
  NO_MODERATION_PLAYER_FILTER,
  staffPlayerName,
  useModerationPlayersScreen,
  type AdminUserRow,
  type ModerationPlayerSort,
} from '@joutio/client/moderation'
import { FlashList, type FlashListRef } from '@shopify/flash-list'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useSharedValue } from 'react-native-reanimated'
import {
  ArrowsDownUpIcon,
  Button,
  CheckCircleIcon,
  Chip,
  CrownSimpleIcon,
  DragToLoadMore,
  EmptyState,
  FeedFooter,
  FlagIcon,
  LargeTitleSpacer,
  ListGroupCell,
  LoadMoreScrollView,
  MagnifyingGlassIcon,
  MobileSheet,
  PlayerRow,
  ProhibitIcon,
  PullToRefresh,
  Screen,
  ScrollToTopPill,
  SearchHeader,
  ShieldCheckIcon,
  Skeleton,
  Text,
  tokens,
  useLargeTitleHeight,
  useTheme,
  useTitleRoom,
  WarningCircleIcon,
} from '@/design-system'
import { errorText } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import { useDebounced } from '@/shared/hooks/use-debounced'
import { router } from '@/shared/navigation/router'
import { playerAvatar } from '@/shared/utils/avatar'
import { feedFooterProps, loadMoreOptions, pagedQuery } from '@/shared/utils/paging'
import { PlayerFiltersForm } from './player-filters-form'

const GUTTER = tokens.space[5]
const DEFAULT_SORT: ModerationPlayerSort = 'RECENT'

function Loading() {
  const t = useT()
  return (
    <View accessible accessibilityLabel={t('common.loading')} style={{ gap: tokens.space[4], paddingHorizontal: GUTTER }}>
      {Array.from({ length: 8 }, (_, index) => (
        <Skeleton key={index} shape="row" />
      ))}
    </View>
  )
}

/**
 * Modération › Joueurs (`moderation.md` § 3) : tous les joueurs de Joutio, comme l'onglet Sujets montre tous les sujets.
 * La pastille d'une ligne dit ce qu'il y a à traiter ; les filtres et la recherche se cumulent.
 */
export function ModerationPlayersScreen() {
  const t = useT()
  const { colors } = useTheme()
  const list = useRef<FlashListRef<AdminUserRow>>(null)
  const [typed, setTyped] = useState('')
  const [focusing, setFocusing] = useState(false)
  const q = useDebounced(typed.trim())
  const [filter, setFilter] = useState(NO_MODERATION_PLAYER_FILTER)
  const [sort, setSort] = useState<ModerationPlayerSort>(DEFAULT_SORT)
  const [sheetOpen, setSheetOpen] = useState(false)
  // Défilement de la liste, publié par `LoadMoreScrollView` : il pilote le grand titre et la pastille.
  const offset = useSharedValue(0)
  const titleRoom = useTitleRoom(useLargeTitleHeight())

  const players = useModerationPlayersScreen({ ...(q && { q }), ...moderationPlayerQuery(filter), sort })
  const source = pagedQuery(players)

  // Comme Sujets : un changement ramène en haut tout de suite, puis à l'arrivée des nouveaux résultats.
  const backToTop = useRef(false)
  useEffect(() => {
    backToTop.current = true
    list.current?.scrollToOffset({ offset: 0, animated: false })
  }, [q, filter, sort])
  useEffect(() => {
    if (!backToTop.current || players.isPlaceholderData || players.isPending) return
    backToTop.current = false
    list.current?.scrollToOffset({ offset: 0, animated: false })
  }, [players.data, players.isPlaceholderData, players.isPending])

  // Un échec de chargement ou de rafraîchissement remplace la liste ; seul l'échec de la page suivante la garde.
  const failed = players.isError && !players.isFetchNextPageError
  // Un joueur signalé entre deux pages remonte dans l'ordre et peut revenir : une seule ligne par joueur.
  const items = useMemo(
    () => (failed ? [] : [...new Map(contentOfPages(players.data?.pages, (page) => page).map((row) => [row.account.userId, row])).values()]),
    [players.data, failed],
  )
  const count = failed ? 0 : (players.data?.pages[0]?.totalElements ?? 0)
  const sortLabel = t(MODERATION_PLAYER_SORTS.find(({ value }) => value === sort)?.label ?? 'moderation.sortRecent')
  const countLabel = t(count > 1 ? 'moderation.playersMany' : 'moderation.playersOne', { count })
  const active = moderationPlayerFilterCount(filter)
  // Rien n'attend : ni un autre mot ni d'autres filtres n'y changeraient rien.
  const nothingToDo = q === '' && filter.reports === 'open' && active === 1
  const reset = () => {
    setFilter(NO_MODERATION_PLAYER_FILTER)
    setSort(DEFAULT_SORT)
  }

  const listHeader = (
    <View style={{ gap: tokens.space[3], paddingBottom: tokens.space[4] }}>
      <LargeTitleSpacer />
      <ScrollView
        horizontal
        scrollsToTop={false}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: GUTTER, gap: tokens.space[3] }}
      >
        <Chip selected={active === 0} onPress={() => setFilter(NO_MODERATION_PLAYER_FILTER)}>
          {t('home.all')}
        </Chip>
        <Chip icon={FlagIcon} selected={filter.reports === 'open'} onPress={() => setFilter({ ...filter, reports: filter.reports === 'open' ? 'all' : 'open' })}>
          {t('workshop.todo')}
        </Chip>
        <Chip icon={ProhibitIcon} selected={filter.state === 'suspended'} onPress={() => setFilter({ ...filter, state: filter.state === 'suspended' ? 'all' : 'suspended' })}>
          {t('moderation.playersSuspended')}
        </Chip>
        <Chip icon={CrownSimpleIcon} selected={filter.premium} onPress={() => setFilter({ ...filter, premium: !filter.premium })}>
          {t('premium.title')}
        </Chip>
        <Chip icon={ShieldCheckIcon} selected={filter.staff} onPress={() => setFilter({ ...filter, staff: !filter.staff })}>
          {t('moderation.staff')}
        </Chip>
      </ScrollView>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: tokens.space[3], paddingHorizontal: GUTTER }}>
        <Text variant="callout" color="muted">
          {countLabel}
        </Text>
        <Chip icon={ArrowsDownUpIcon} onPress={() => setSheetOpen(true)}>
          {sortLabel}
        </Chip>
      </View>
    </View>
  )

  const emptyState = players.isPending ? (
    <Loading />
  ) : failed ? (
    <EmptyState
      icon={WarningCircleIcon}
      title={t('moderation.playersError')}
      description={errorText(players.error)}
      action={
        <Button style={{ alignSelf: 'center' }} loading={players.isRefetching} onPress={() => void players.refetch()}>
          {t('common.retry')}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={nothingToDo ? CheckCircleIcon : MagnifyingGlassIcon}
      title={t(nothingToDo ? 'moderation.todoEmptyTitle' : 'social.noPlayer')}
      description={t(nothingToDo ? 'moderation.playersTodoText' : 'moderation.playersNotFoundText')}
      action={
        <Button
          style={{ alignSelf: 'center' }}
          onPress={() => {
            reset()
            setTyped('')
          }}
        >
          {t(nothingToDo ? 'moderation.seeAllPlayers' : 'topics.reset')}
        </Button>
      }
    />
  )

  return (
    <Screen
      scroll={false}
      title={t('search.players')}
      back={t('moderation.title')}
      onBack={() => router.back()}
      scrollY={offset}
      searching={focusing}
      sticky={
        <SearchHeader
          value={typed}
          onChange={setTyped}
          onSearchingChange={setFocusing}
          placeholder={t('moderation.playersSearch')}
          onFilter={() => setSheetOpen(true)}
          filterDot={active > 0 || sort !== DEFAULT_SORT}
        />
      }
      overlay={
        <MobileSheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          title={t('topics.filters')}
          action={
            <Button variant="plain" size="S" onPress={reset}>
              {t('topics.reset')}
            </Button>
          }
          footer={
            <Button full onPress={() => setSheetOpen(false)}>
              {t('topics.show', { count: countLabel })}
            </Button>
          }
        >
          <PlayerFiltersForm filter={filter} onFilter={setFilter} sort={sort} onSort={setSort} />
        </MobileSheet>
      }
    >
      <View style={{ flex: 1 }}>
        <PullToRefresh onRefresh={() => players.refetch()}>
          {(pull) => (
            <DragToLoadMore {...loadMoreOptions(source)}>
              <FlashList
                ref={list}
                renderScrollComponent={LoadMoreScrollView}
                // Activé par défaut en v2 : à un nouveau tri, il garderait en vue le joueur affiché avant, au lieu du haut.
                maintainVisibleContentPosition={{ disabled: true }}
                {...pull}
                style={{ flex: 1, backgroundColor: colors.bg }}
                data={items}
                // La dernière ligne porte les coins bas de la carte : une page ajoutée la fait changer.
                extraData={items}
                keyExtractor={(item) => item.account.userId}
                contentContainerStyle={{ flexGrow: 1, paddingTop: tokens.space[3], paddingBottom: tokens.space[7] + titleRoom.extra }}
                onLayout={titleRoom.onLayout}
                onContentSizeChange={titleRoom.onContentSizeChange}
                showsVerticalScrollIndicator={false}
                keyboardDismissMode="on-drag"
                keyboardShouldPersistTaps="handled"
                ListHeaderComponent={listHeader}
                ListEmptyComponent={emptyState}
                renderItem={({ item, index }) => (
                  <ListGroupCell surface="surface" first={index === 0} last={index === items.length - 1} style={{ marginHorizontal: GUTTER }}>
                    <PlayerRow
                      name={staffPlayerName(item.account.status, item.player?.pseudonym, t)}
                      premium={item.player?.premium}
                      src={item.player ? playerAvatar(item.player) : undefined}
                      sub={moderationPlayerSummary(item.account, t)}
                      reports={item.account.openReports}
                      chevron
                      last={index === items.length - 1}
                      onPress={() => router.push({ pathname: '/moderation/players/[userId]', params: { userId: item.account.userId } })}
                    />
                  </ListGroupCell>
                )}
                ListFooterComponent={
                  items.length > 0 ? <FeedFooter style={{ marginTop: tokens.space[4], marginHorizontal: GUTTER }} {...feedFooterProps(source)} endLabel={t('social.end')} /> : undefined
                }
              />
            </DragToLoadMore>
          )}
        </PullToRefresh>
        <ScrollToTopPill scroll={offset} onPress={() => list.current?.scrollToOffset({ offset: 0, animated: true })} />
      </View>
    </Screen>
  )
}