import { NotificationButton } from '@/features/notifications/components/notification-button'
import { SettingsButton } from '@/features/settings/components/settings-button'
import { useScrollToTop } from 'expo-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { FlashList, type FlashListRef } from '@shopify/flash-list'
import { ScrollView, useWindowDimensions, View } from 'react-native'
import { useSharedValue } from 'react-native-reanimated'
import {
  PullToRefresh,
  ArrowsDownUpIcon,
  Button,
  Chip,
  DragToLoadMore,
  EmptyState,
  SquaresFourIcon,
  type ListRowProps,
  HeartIcon,
  PencilSimpleIcon,
  FeedFooter,
  FlagIcon,
  ListGroup,
  ListRow,
  LoadMoreScrollView,
  MagnifyingGlassIcon,
  MobileSheet,
  RadioGroup,
  ScrollToTopPill,
  Screen,
  SearchHeader,
  LargeTitleSpacer,
  useTitleRoom,
  useLargeTitleHeight,
  SealCheckIcon,
  SectionHeader,
  ShieldCheckIcon,
  Skeleton,
  Text,
  TOPIC_TILE_TITLE_HEIGHT,
  TOPIC_TILE_VISUAL,
  TopicTile,
  tokens,
  useTheme,
  WarningCircleIcon,
} from '@/design-system'
import { openTopic } from '@/features/topic'
import { useSessionScreen } from '@joutio/client/account'
import { contentOfPages } from '@joutio/client/core'
import {
  NO_STAFF_TOPIC_FILTER,
  STAFF_TOPIC_STATES,
  staffTopicFilterCount,
  staffTopicQuery,
  useStaffTopicsScreen,
  useTopicsScreen,
  type StaffTopicFilter,
  type StaffTopicItem,
  type TopicCategory,
  type TopicItem,
  type TopicScope,
  type TopicSort,
} from '@joutio/client/topics'
import { pageSizeFor } from '../lib/catalogue'
import { useDebounced } from '@/shared/hooks/use-debounced'
import { useOnline } from '@/shared/hooks/use-online'
import { feedFooterProps, pagedQuery } from '@/shared/utils/paging'
import { categoryKey, t, useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'
import { router } from '@/shared/navigation/router'

const GUTTER = tokens.space[5]
/** Écarts de la grille : 12 px entre colonnes, 16 px entre rangées. */
const GAP_X = tokens.space[4]
const GAP_Y = tokens.space[5]
/** Largeur minimale d'une colonne : 3 colonnes sur téléphone, 5 sur l'iPhone Duo ouvert. */
const MIN_COLUMN = 96
const columnsFor = (width: number) => Math.max(1, Math.floor((width - GUTTER * 2 + GAP_X) / (MIN_COLUMN + GAP_X)))
const SORTS = (): { value: TopicSort; label: string }[] => [
  { value: 'POPULAR', label: t('topics.sortPopular') },
  { value: 'MOST_PLAYED', label: t('topics.sortPlayed') },
  { value: 'RECENT', label: t('topics.sortRecent') },
]
const DEFAULT_SORT: TopicSort = 'POPULAR'
/** « Mes thèmes » (`sujets.md` § 2, 2026-11-13, remplace « Masquer les sujets suivis »). */
const SCOPES = (): { value: TopicScope; label: string; icon: NonNullable<ListRowProps['icon']> }[] => [
  { value: 'ALL', label: t('topics.scopeAll'), icon: SquaresFourIcon },
  { value: 'FOLLOWED', label: t('topics.scopeFollowed'), icon: HeartIcon },
  { value: 'MINE', label: t('topics.scopeMine'), icon: PencilSimpleIcon },
]

const countLabel = (count: number) => `${count} ${count > 1 ? 'sujets' : 'sujet'}`
const toggle = (list: readonly TopicCategory[], category: TopicCategory) =>
  list.includes(category) ? list.filter((item) => item !== category) : [...list, category]

type ListedTopic = TopicItem & Partial<Pick<StaffTopicItem, 'status' | 'todo' | 'notices'>>

/** Un brouillon ou un sujet fermé n'a pas de fiche publique : le staff l'ouvre dans Mon sujet. */
const open = (topic: ListedTopic) =>
  (topic.status ?? 'PUBLISHED') === 'PUBLISHED' ? openTopic('topics', topic) : router.push({ pathname: '/workshop/[id]', params: { id: topic.topicId } })

/** Ce que le staff ajoute aux filtres des joueurs (`sujets.md`, Staff) ; tout se cumule. */
function StaffFilters({ filter, onChange }: { filter: StaffTopicFilter; onChange: (filter: StaffTopicFilter) => void }) {
  const t = useT()
  return (
    <View style={{ gap: tokens.space[4] }}>
      <SectionHeader title={t('topics.staff')} />
      <ListGroup>
        <ListRow icon={ShieldCheckIcon} label={t('workshop.todo')} control="toggle" on={filter.todo} onToggle={() => onChange({ ...filter, todo: !filter.todo })} />
        <ListRow icon={FlagIcon} label={t('topics.reported')} control="toggle" on={filter.reported} onToggle={() => onChange({ ...filter, reported: !filter.reported })} />
        <ListRow icon={SealCheckIcon} label={t('topics.official')} control="toggle" on={filter.official} onToggle={() => onChange({ ...filter, official: !filter.official })} last />
      </ListGroup>
      <ListGroup>
        <RadioGroup label={t('topics.state')}>
          {STAFF_TOPIC_STATES.map(({ value, label }, index) => (
            <ListRow key={value} label={t(label)} control="radio" on={filter.state === value} onToggle={() => onChange({ ...filter, state: value })} last={index === STAFF_TOPIC_STATES.length - 1} />
          ))}
        </RadioGroup>
      </ListGroup>
    </View>
  )
}

/** Neuf pictogrammes et titres en squelette, sur la grille des tuiles. */
function Loading({ animated = true, columns, tile }: { animated?: boolean; columns: number; tile: number }) {
  const t = useT()
  return (
    <View
      accessible
      accessibilityLabel={t('home.loading')}
      style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP_X, rowGap: GAP_Y, paddingHorizontal: GUTTER }}
    >
      {Array.from({ length: Math.max(9, columns) }, (_, index) => (
        <View key={index} style={{ width: tile, alignItems: 'center', gap: tokens.space[3] }}>
          <Skeleton shape="card" animated={animated} style={{ width: TOPIC_TILE_VISUAL, height: TOPIC_TILE_VISUAL }} />
          <View style={{ alignSelf: 'stretch', gap: tokens.space[2], height: TOPIC_TILE_TITLE_HEIGHT, alignItems: 'center' }}>
            <Skeleton animated={animated} width="90%" />
            <Skeleton animated={animated} width="60%" />
          </View>
        </View>
      ))}
    </View>
  )
}

/**
 * Sujets (`design/specs/screens/sujets.md`) : en-tête de recherche animé avec les composants Joutio ;
 * puces d'univers, compteur et tri ; grille adaptative de `TopicTile` (colonnes d'au moins 96 px), pages en rangées
 * pleines (environ 20 sujets). Toucher Sujets remonte en haut. Le staff y gère tous les sujets : ses filtres en plus, et
 * ce qui attend sur chaque vignette.
 */
export function TopicsScreen() {
  const t = useT()
  const { colors } = useTheme()
  const { width } = useWindowDimensions()
  // Autant de colonnes que la largeur en permet (pliable ouvert compris) ; la place restante va aux colonnes.
  const columns = columnsFor(width)
  const tile = (width - GUTTER * 2 - GAP_X * (columns - 1)) / columns
  const cell = width / columns
  const list = useRef<FlashListRef<ListedTopic>>(null)
  useScrollToTop(list)

  const [query, setQuery] = useState('')
  const [categories, setCategories] = useState<TopicCategory[]>([])
  const [sort, setSort] = useState<TopicSort>(DEFAULT_SORT)
  const [scope, setScope] = useState<TopicScope>('ALL')
  const staff = useSessionScreen().data?.staff ?? false
  const [staffFilter, setStaffFilter] = useState(NO_STAFF_TOPIC_FILTER)
  const [sheetOpen, setSheetOpen] = useState(false)
  // Défilement de la liste, publié par `LoadMoreScrollView` : il pilote le grand titre et la pastille.
  const offset = useSharedValue(0)
  const [searching, setSearching] = useState(false)
  const titleHeight = useLargeTitleHeight()
  const titleRoom = useTitleRoom(titleHeight)

  const search = useDebounced(query.trim())
  const size = pageSizeFor(columns)
  const filters = useMemo(() => ({ q: search || undefined, categories, sort, scope, size }), [search, categories, sort, scope, size])
  const catalog = useTopicsScreen(filters, { enabled: !staff })
  const every = useStaffTopicsScreen({ ...filters, ...staffTopicQuery(staffFilter) }, { enabled: staff })
  const topics = staff ? every : catalog
  const online = useOnline()

  // Un changement de recherche, de filtre ou de tri ramène au seuil de collage (ici, le haut de la grille) : tout de
  // suite, puis à l'arrivée des nouveaux résultats (l'ancienne page reste affichée en attendant, `keepPreviousData`).
  const backToTop = useRef(false)
  useEffect(() => {
    backToTop.current = true
    list.current?.scrollToOffset({ offset: 0, animated: false })
  }, [filters, staffFilter])
  useEffect(() => {
    if (!backToTop.current || topics.isPlaceholderData || topics.isPending) return
    backToTop.current = false
    list.current?.scrollToOffset({ offset: 0, animated: false })
  }, [topics.data, topics.isPlaceholderData, topics.isPending])

  // Un tri à égalité (abonnés, parties) peut renvoyer un même sujet sur deux pages : une seule carte par sujet.
  // Un échec de chargement ou de rafraîchissement remplace la vue (jamais l'ancienne grille sous le message d'erreur) ;
  // seul l'échec de la page suivante garde la liste, avec son pied « Réessayer ».
  const failed = topics.isError && !topics.isFetchNextPageError
  const items = useMemo(() => {
    if (failed) return []
    const found: ListedTopic[] = staff
      ? contentOfPages(every.data?.pages, (page) => page.topics).map(({ topic, status, todo, notices }) => ({ ...topic, status, todo, notices }))
      : contentOfPages(catalog.data?.pages, (page) => page.topics)
    return [...new Map(found.map((topic) => [topic.topicId, topic])).values()]
  }, [staff, every.data, catalog.data, failed])
  // Compteur et univers : portés par l'écran, dans la portée « Mes thèmes » (les univers sans le filtre d'univers).
  const first = topics.data?.pages[0]
  const count = first?.topics.totalElements ?? 0
  const universes = first?.universes ?? []
  const quick = universes.filter((universe) => universe.count > 0).map((universe) => universe.category)
  const reset = () => {
    setCategories([])
    setSort(DEFAULT_SORT)
    setScope('ALL')
    setStaffFilter(NO_STAFF_TOPIC_FILTER)
  }
  // Rien n'attend : ni un autre mot ni d'autres filtres n'y changeraient rien.
  const nothingToDo = staff && (staffFilter.todo || staffFilter.reported) && !search && categories.length === 0 && scope === 'ALL'

  const remaining = first ? count - items.length : 0
  const remainingLabel = remaining > 0 ? `${remaining} ${remaining > 1 ? 'autres sujets' : 'autre sujet'}` : undefined
  const sortLabel = SORTS().find((option) => option.value === sort)?.label ?? ''

  const listHeader = (
    <View style={{ gap: tokens.space[3], paddingBottom: tokens.space[4] }}>
      <LargeTitleSpacer />
      <ScrollView
        horizontal
        scrollsToTop={false}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: GUTTER, gap: tokens.space[3] }}
      >
        {staff && (
          <Chip icon={ShieldCheckIcon} selected={staffFilter.todo} onPress={() => setStaffFilter({ ...staffFilter, todo: !staffFilter.todo })}>
            {t('workshop.todo')}
          </Chip>
        )}
        {staff && (
          <Chip icon={FlagIcon} selected={staffFilter.reported} onPress={() => setStaffFilter({ ...staffFilter, reported: !staffFilter.reported })}>
            {t('topics.reported')}
          </Chip>
        )}
        <Chip selected={categories.length === 0} onPress={() => setCategories([])}>
          {t('home.all')}
        </Chip>
        {quick.map((category) => (
          <Chip key={category} selected={categories.includes(category)} onPress={() => setCategories(toggle(categories, category))}>
            {t(categoryKey(category))}
          </Chip>
        ))}
      </ScrollView>
      {/* Hors connexion (`etats-systeme.md`) : la bannière remplace le compteur et le tri, squelettes fixes dessous. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: tokens.space[3], paddingHorizontal: GUTTER }}>
        <Text variant="callout" color="muted">
          {online ? countLabel(failed ? 0 : count) : ' '}
        </Text>
        <Chip icon={ArrowsDownUpIcon} onPress={() => setSheetOpen(true)}>
          {sortLabel}
        </Chip>
      </View>
    </View>
  )

  const emptyState =
    topics.isPending || !online ? (
      <Loading animated={online} columns={columns} tile={tile} />
    ) : failed ? (
      <EmptyState
        icon={WarningCircleIcon}
        title={t('topics.errorTitle')}
        description={errorText(topics.error)}
        action={
          <Button style={{ alignSelf: 'center' }} loading={topics.isRefetching} onPress={() => void topics.refetch()}>
            {t('callback.retry')}
          </Button>
        }
      />
    ) : (
      <EmptyState
        icon={nothingToDo ? ShieldCheckIcon : MagnifyingGlassIcon}
        title={t(nothingToDo ? 'moderation.todoEmptyTitle' : 'topics.emptyTitle')}
        description={t(nothingToDo ? (staffFilter.reported ? 'topics.reportedText' : 'topics.todoText') : 'topics.emptyText')}
        action={
          <Button
            style={{ alignSelf: 'center' }}
            onPress={() => {
              reset()
              setQuery('')
            }}
          >
            {t('topics.reset')}
          </Button>
        }
      />
    )

  return (
    <Screen
      scroll={false}
      title={t('nav.topics')}
      scrollY={offset}
      searching={searching}
      actions={
        <>
          <NotificationButton />
          <SettingsButton />
        </>
      }
      sticky={
        <SearchHeader
          value={query}
          onChange={setQuery}
          onSearchingChange={setSearching}
          placeholder={t('topics.search')}
          onFilter={() => setSheetOpen(true)}
          filterDot={categories.length > 0 || sort !== DEFAULT_SORT || scope !== 'ALL' || (staff && staffTopicFilterCount(staffFilter) > 0)}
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
              {t('topics.show', { count: countLabel(count) })}
            </Button>
          }
        >
          <View style={{ gap: tokens.space[6] }}>
            {staff && <StaffFilters filter={staffFilter} onChange={setStaffFilter} />}
            <View style={{ gap: tokens.space[4] }}>
              <SectionHeader title={t('topics.universes')} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[3] }}>
                {universes.map(({ category }) => (
                  <Chip key={category} selected={categories.includes(category)} onPress={() => setCategories(toggle(categories, category))}>
                    {t(categoryKey(category))}
                  </Chip>
                ))}
              </View>
            </View>
            <View style={{ gap: tokens.space[4] }}>
              <SectionHeader title={t('topics.sortBy')} />
              <ListGroup>
                <RadioGroup label={t('topics.sortBy')}>
                  {SORTS().map((option, index) => (
                    <ListRow
                      key={option.value}
                      label={option.label}
                      control="radio"
                      on={sort === option.value}
                      onToggle={() => setSort(option.value)}
                      last={index === SORTS().length - 1}
                    />
                  ))}
                </RadioGroup>
              </ListGroup>
            </View>
            <View style={{ gap: tokens.space[4] }}>
              <SectionHeader title={t('topics.scope')} />
              <ListGroup>
                <RadioGroup label={t('topics.scope')}>
                  {SCOPES().map((option, index) => (
                    <ListRow
                      key={option.value}
                      icon={option.icon}
                      label={option.label}
                      control="radio"
                      on={scope === option.value}
                      onToggle={() => setScope(option.value)}
                      last={index === SCOPES().length - 1}
                    />
                  ))}
                </RadioGroup>
              </ListGroup>
            </View>
          </View>
        </MobileSheet>
      }
    >
      <View style={{ flex: 1 }}>
        {/* Suite : traction en bas de la grille (`DragToLoadMore`), loader sous la liste. */}
        <PullToRefresh onRefresh={() => topics.refetch()}>
          {(pull) => (
            <DragToLoadMore
              enabled={Boolean(topics.hasNextPage) && !topics.isFetchNextPageError}
              loading={topics.isFetchingNextPage}
              onLoadMore={() => topics.fetchNextPage()}
            >
              <FlashList
                key={columns}
                ref={list}
                renderScrollComponent={LoadMoreScrollView}
                // Activé par défaut en v2 : à un nouveau tri, il garderait en vue le sujet affiché avant, au lieu du haut.
                maintainVisibleContentPosition={{ disabled: true }}
                {...pull}
                style={{ flex: 1, backgroundColor: colors.bg }}
                data={items}
                keyExtractor={(topic) => topic.topicId}
                numColumns={columns}
                contentContainerStyle={{ flexGrow: 1, paddingTop: tokens.space[3], paddingBottom: tokens.space[7] + titleRoom.extra }}
                onLayout={titleRoom.onLayout}
                onContentSizeChange={titleRoom.onContentSizeChange}
                showsVerticalScrollIndicator={false}
                keyboardDismissMode="on-drag"
                keyboardShouldPersistTaps="handled"
                ListHeaderComponent={listHeader}
                ListEmptyComponent={emptyState}
                renderItem={({ item, index }) => {
                  // Cellules de largeur égale (`width / columns`) : le décalage place chaque tuile sur la grille gouttière + écarts.
                  const left = GUTTER + (index % columns) * (tile + GAP_X - cell)
                  return (
                    <View style={{ paddingLeft: left, paddingBottom: GAP_Y }}>
                      <TopicTile
                        style={{ width: tile }}
                        official={item.official}
                        title={item.name}
                        category={item.category}
                        pictogram={item.pictogramUrl ?? undefined}
                        image={item.bannerUrl ?? undefined}
                        badge={item.todo}
                        reports={item.notices}
                        onPress={() => open(item)}
                      />
                    </View>
                  )
                }}
                ListFooterComponent={
                  items.length > 0 ? (
                    <FeedFooter
                      style={{ marginHorizontal: GUTTER }}
                      {...feedFooterProps(pagedQuery(topics))}
                      endLabel={t('topics.end')}
                      remainingLabel={remainingLabel}
                    />
                  ) : undefined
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
