import { contentOfPages } from '@joutio/client/core'
import {
  MODERATION_TOPIC_FILTERS,
  MODERATION_TOPIC_SORTS,
  moderationTopicSummary,
  useModerationTopicsScreen,
  type ModerationTopicFilter,
  type ModerationTopicItem,
  type ModerationTopicSort,
} from '@joutio/client/moderation'
import type { TopicCategory } from '@joutio/client/topics'
import { FlashList, type FlashListRef } from '@shopify/flash-list'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useSharedValue } from 'react-native-reanimated'
import {
  ArrowsDownUpIcon,
  Button,
  Chip,
  DragToLoadMore,
  EmptyState,
  FeedFooter,
  LargeTitleSpacer,
  ListGroup,
  ListGroupCell,
  ListRow,
  LoadMoreScrollView,
  MagnifyingGlassIcon,
  MobileSheet,
  PullToRefresh,
  RadioGroup,
  Screen,
  ScrollToTopPill,
  SearchHeader,
  SectionHeader,
  ShieldCheckIcon,
  Skeleton,
  Text,
  tokens,
  TopicRow,
  useLargeTitleHeight,
  useTheme,
  useTitleRoom,
  WarningCircleIcon,
} from '@/design-system'
import { openMyTopic } from '@/features/authoring'
import { errorText } from '@/lib/errors'
import { categoryKey, useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { useDebounced } from '@/shared/hooks/use-debounced'
import { feedFooterProps, loadMoreOptions, pagedQuery } from '@/shared/utils/paging'

const GUTTER = tokens.space[5]
const UNIVERSES = Object.keys(tokens.category) as TopicCategory[]
const DEFAULT_FILTER: ModerationTopicFilter = 'official'
const DEFAULT_SORT: ModerationTopicSort = 'UPDATED'

const toggle = (list: TopicCategory[], category: TopicCategory) => (list.includes(category) ? list.filter((item) => item !== category) : [...list, category])

/** Huit lignes en squelette, dans la carte de la liste. */
function Loading() {
  const t = useT()
  return (
    <View accessible accessibilityLabel={t('common.loading')} style={{ paddingHorizontal: GUTTER }}>
      <ListGroup surface="surface">
        {Array.from({ length: 8 }, (_, index) => (
          <View
            key={index}
            style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: tokens.space[4], paddingHorizontal: tokens.space[5], paddingVertical: tokens.space[3] }}
          >
            <Skeleton shape="card" style={{ width: 44, height: 44 }} />
            <View style={{ flex: 1, gap: tokens.space[3] }}>
              <Skeleton width="55%" />
              <Skeleton width="75%" />
            </View>
          </View>
        ))}
      </ListGroup>
    </View>
  )
}

/**
 * Modération › Sujets (`moderation.md` § 3) : tous les sujets, brouillons compris, avec la recherche, les filtres et le
 * tri de l'onglet Sujets. Une ligne ouvre Mon sujet, où le staff agit.
 */
export function ModerationTopicsScreen() {
  const t = useT()
  const { colors } = useTheme()
  const list = useRef<FlashListRef<ModerationTopicItem>>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<ModerationTopicFilter>(DEFAULT_FILTER)
  const [categories, setCategories] = useState<TopicCategory[]>([])
  const [sort, setSort] = useState<ModerationTopicSort>(DEFAULT_SORT)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [searching, setSearching] = useState(false)
  // Défilement de la liste, publié par `LoadMoreScrollView` : il pilote le grand titre et la pastille.
  const offset = useSharedValue(0)
  const titleRoom = useTitleRoom(useLargeTitleHeight())

  const search = useDebounced(query.trim())
  const filters = useMemo(
    () => ({ q: search || undefined, categories, sort, ...MODERATION_TOPIC_FILTERS.find(({ value }) => value === filter)?.query }),
    [search, categories, sort, filter],
  )
  const topics = useModerationTopicsScreen(filters)
  const source = pagedQuery(topics)

  // Comme Sujets : un changement ramène en haut tout de suite, puis à l'arrivée des nouveaux résultats.
  const backToTop = useRef(false)
  useEffect(() => {
    backToTop.current = true
    list.current?.scrollToOffset({ offset: 0, animated: false })
  }, [filters])
  useEffect(() => {
    if (!backToTop.current || topics.isPlaceholderData || topics.isPending) return
    backToTop.current = false
    list.current?.scrollToOffset({ offset: 0, animated: false })
  }, [topics.data, topics.isPlaceholderData, topics.isPending])

  // Un échec de chargement ou de rafraîchissement remplace la liste ; seul l'échec de la page suivante la garde.
  const failed = topics.isError && !topics.isFetchNextPageError
  // Un sujet modifié entre deux pages remonte dans l'ordre et peut revenir : une seule ligne par sujet.
  const items = useMemo(
    () => (failed ? [] : [...new Map(contentOfPages(topics.data?.pages, (page) => page).map((item) => [item.topic.topicId, item])).values()]),
    [topics.data, failed],
  )
  const count = failed ? 0 : (topics.data?.pages[0]?.totalElements ?? 0)
  const countLabel = t(count > 1 ? 'topics.countMany' : 'topics.countOne', { count })
  const sortLabel = t(MODERATION_TOPIC_SORTS.find(({ value }) => value === sort)?.label ?? 'moderation.sortUpdated')
  const reset = () => {
    setFilter(DEFAULT_FILTER)
    setCategories([])
    setSort(DEFAULT_SORT)
  }

  const listHeader = (
    <View style={{ gap: tokens.space[3], paddingBottom: tokens.space[4] }}>
      <LargeTitleSpacer />
      <ScrollView horizontal scrollsToTop={false} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: tokens.space[3] }}>
        {MODERATION_TOPIC_FILTERS.map(({ value, label }) => (
          <Chip key={value} selected={filter === value} onPress={() => setFilter(value)}>
            {t(label)}
          </Chip>
        ))}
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

  const emptyState = topics.isPending ? (
    <Loading />
  ) : failed ? (
    <EmptyState
      icon={WarningCircleIcon}
      title={t('topics.errorTitle')}
      description={errorText(topics.error)}
      action={
        <Button style={{ alignSelf: 'center' }} loading={topics.isRefetching} onPress={() => void topics.refetch()}>
          {t('common.retry')}
        </Button>
      }
    />
  ) : filter === 'todo' && !search && categories.length === 0 ? (
    // Rien n'attend : ni un autre mot ni d'autres filtres n'y changeraient rien.
    <EmptyState icon={ShieldCheckIcon} title={t('moderation.todoEmptyTitle')} description={t('moderation.todoEmptyText')} />
  ) : (
    <EmptyState
      icon={MagnifyingGlassIcon}
      title={t('topics.emptyTitle')}
      description={t('topics.emptyText')}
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
      back={t('moderation.title')}
      onBack={() => router.back()}
      scrollY={offset}
      searching={searching}
      sticky={
        <SearchHeader
          value={query}
          onChange={setQuery}
          onSearchingChange={setSearching}
          placeholder={t('topics.search')}
          onFilter={() => setSheetOpen(true)}
          filterDot={categories.length > 0 || sort !== DEFAULT_SORT || filter !== DEFAULT_FILTER}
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
          <View style={{ gap: tokens.space[6] }}>
            <View style={{ gap: tokens.space[4] }}>
              <SectionHeader title={t('topics.universes')} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[3] }}>
                {UNIVERSES.map((category) => (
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
                  {MODERATION_TOPIC_SORTS.map(({ value, label }, index) => (
                    <ListRow key={value} label={t(label)} control="radio" on={sort === value} onToggle={() => setSort(value)} last={index === MODERATION_TOPIC_SORTS.length - 1} />
                  ))}
                </RadioGroup>
              </ListGroup>
            </View>
            <View style={{ gap: tokens.space[4] }}>
              <SectionHeader title={t('moderation.shown')} />
              <ListGroup>
                <RadioGroup label={t('moderation.shown')}>
                  {MODERATION_TOPIC_FILTERS.map(({ value, label }, index) => (
                    <ListRow key={value} label={t(label)} control="radio" on={filter === value} onToggle={() => setFilter(value)} last={index === MODERATION_TOPIC_FILTERS.length - 1} />
                  ))}
                </RadioGroup>
              </ListGroup>
            </View>
          </View>
        </MobileSheet>
      }
    >
      <View style={{ flex: 1 }}>
        <PullToRefresh onRefresh={() => topics.refetch()}>
          {(pull) => (
            <DragToLoadMore {...loadMoreOptions(source)}>
              <FlashList
                ref={list}
                renderScrollComponent={LoadMoreScrollView}
                // Activé par défaut en v2 : à un nouveau tri, il garderait en vue le sujet affiché avant, au lieu du haut.
                maintainVisibleContentPosition={{ disabled: true }}
                {...pull}
                style={{ flex: 1, backgroundColor: colors.bg }}
                data={items}
                // La dernière ligne porte les coins bas de la carte : une page ajoutée la fait changer.
                extraData={items}
                keyExtractor={(item) => item.topic.topicId}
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
                    <TopicRow
                      title={item.topic.name}
                      official={item.topic.official}
                      category={item.topic.category}
                      pictogram={item.topic.pictogramUrl ?? undefined}
                      image={item.topic.bannerUrl ?? undefined}
                      sub={moderationTopicSummary(item, t)}
                      badge={item.todo}
                      onPress={() => openMyTopic(item.topic)}
                      last={index === items.length - 1}
                    />
                  </ListGroupCell>
                )}
                ListFooterComponent={
                  items.length > 0 ? <FeedFooter style={{ marginTop: tokens.space[4], marginHorizontal: GUTTER }} {...feedFooterProps(source)} endLabel={t('topics.end')} /> : undefined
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
