import { contentOfPages } from '@joutio/client/core'
import {
  NO_STAFF_MEDIA_FILTER,
  STAFF_MEDIA_ORIGINS,
  STAFF_MEDIA_SORTS,
  staffMediaFilterCount,
  staffMediaLabel,
  staffMediaQuery,
  staffMediaSummary,
  useStaffMediaScreen,
  type StaffMediaItem,
  type StaffMediaSort,
} from '@joutio/client/moderation'
import { FlashList, type FlashListRef } from '@shopify/flash-list'
import { Image } from 'expo-image'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useSharedValue } from 'react-native-reanimated'
import {
  ArrowsDownUpIcon,
  Button,
  Chip,
  DragToLoadMore,
  EmptyState,
  EyeSlashIcon,
  FeedFooter,
  ImagesIcon,
  LargeTitleSpacer,
  ListGroupCell,
  ListRow,
  LoadMoreScrollView,
  MagnifyingGlassIcon,
  MobileSheet,
  PullToRefresh,
  Screen,
  ScrollToTopPill,
  SearchHeader,
  Skeleton,
  Text,
  tokens,
  useLargeTitleHeight,
  useTheme,
  useTitleRoom,
  WarningCircleIcon,
} from '@/design-system'
import { errorText } from '@/lib/errors'
import { useLanguage, useT } from '@/lib/i18n'
import { useDebounced } from '@/shared/hooks/use-debounced'
import { router } from '@/shared/navigation/router'
import { feedFooterProps, loadMoreOptions, pagedQuery } from '@/shared/utils/paging'
import { MediaFiltersForm } from './media-filters-form'

const GUTTER = tokens.space[5]
const DEFAULT_SORT: StaffMediaSort = 'RECENT'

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

/** Modération › Médias (`moderation.md` § 7) : toutes les images stockées ; recherche, filtres et tri se cumulent. */
export function ModerationMediaScreen() {
  const t = useT()
  const language = useLanguage()
  const { colors, radius } = useTheme()
  const list = useRef<FlashListRef<StaffMediaItem>>(null)
  const [typed, setTyped] = useState('')
  const [focusing, setFocusing] = useState(false)
  const q = useDebounced(typed.trim())
  const [filter, setFilter] = useState(NO_STAFF_MEDIA_FILTER)
  const [sort, setSort] = useState<StaffMediaSort>(DEFAULT_SORT)
  const [sheetOpen, setSheetOpen] = useState(false)
  // Défilement de la liste, publié par `LoadMoreScrollView` : il pilote le grand titre et la pastille.
  const offset = useSharedValue(0)
  const titleRoom = useTitleRoom(useLargeTitleHeight())

  const media = useStaffMediaScreen({ ...(q && { q }), ...staffMediaQuery(filter), sort })
  const source = pagedQuery(media)

  // Comme Sujets : un changement ramène en haut tout de suite, puis à l'arrivée des nouveaux résultats.
  const backToTop = useRef(false)
  useEffect(() => {
    backToTop.current = true
    list.current?.scrollToOffset({ offset: 0, animated: false })
  }, [q, filter, sort])
  useEffect(() => {
    if (!backToTop.current || media.isPlaceholderData || media.isPending) return
    backToTop.current = false
    list.current?.scrollToOffset({ offset: 0, animated: false })
  }, [media.data, media.isPlaceholderData, media.isPending])

  // Un échec de chargement ou de rafraîchissement remplace la liste ; seul l'échec de la page suivante la garde.
  const failed = media.isError && !media.isFetchNextPageError
  // Un envoi entre deux pages décale la suivante : une seule ligne par image.
  const items = useMemo(
    () => (failed ? [] : [...new Map(contentOfPages(media.data?.pages, (page) => page.media).map((image) => [image.key, image])).values()]),
    [media.data, failed],
  )
  const count = failed ? 0 : (media.data?.pages[0]?.media.totalElements ?? 0)
  const sortLabel = t(STAFF_MEDIA_SORTS.find(({ value }) => value === sort)?.label ?? 'moderation.mediaSortRecent')
  const countLabel = t(count > 1 ? 'moderation.mediaMany' : 'moderation.mediaOne', { count })
  const active = staffMediaFilterCount(filter)
  const reset = () => {
    setFilter(NO_STAFF_MEDIA_FILTER)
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
        <Chip selected={active === 0} onPress={() => setFilter(NO_STAFF_MEDIA_FILTER)}>
          {t('moderation.mediaAll')}
        </Chip>
        {STAFF_MEDIA_ORIGINS.slice(1).map(({ value, label }) => (
          <Chip key={value} selected={filter.origin === value} onPress={() => setFilter({ ...filter, origin: filter.origin === value ? 'all' : value })}>
            {t(label)}
          </Chip>
        ))}
        <Chip icon={EyeSlashIcon} selected={filter.usage === 'unused'} onPress={() => setFilter({ ...filter, usage: filter.usage === 'unused' ? 'all' : 'unused' })}>
          {t('moderation.mediaNowhere')}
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

  const emptyState = media.isPending ? (
    <Loading />
  ) : failed ? (
    <EmptyState
      icon={WarningCircleIcon}
      title={t('moderation.mediaError')}
      description={errorText(media.error)}
      action={
        <Button style={{ alignSelf: 'center' }} loading={media.isRefetching} onPress={() => void media.refetch()}>
          {t('common.retry')}
        </Button>
      }
    />
  ) : q === '' && active === 0 ? (
    <EmptyState icon={ImagesIcon} title={t('moderation.mediaEmpty')} />
  ) : (
    <EmptyState
      icon={MagnifyingGlassIcon}
      title={t('moderation.mediaNotFound')}
      description={t('moderation.mediaNotFoundText')}
      action={
        <Button
          style={{ alignSelf: 'center' }}
          onPress={() => {
            reset()
            setTyped('')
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
      title={t('moderation.media')}
      back={t('moderation.title')}
      onBack={() => router.back()}
      scrollY={offset}
      searching={focusing}
      sticky={
        <SearchHeader
          value={typed}
          onChange={setTyped}
          onSearchingChange={setFocusing}
          placeholder={t('moderation.mediaSearch')}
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
          <MediaFiltersForm filter={filter} onFilter={setFilter} sort={sort} onSort={setSort} />
        </MobileSheet>
      }
    >
      <View style={{ flex: 1 }}>
        <PullToRefresh onRefresh={() => media.refetch()}>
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
                keyExtractor={(item) => item.key}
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
                    <ListRow
                      leading={<Image source={item.url} recyclingKey={item.key} contentFit="cover" style={{ width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.raised }} />}
                      label={staffMediaLabel(item, t)}
                      truncate
                      sub={staffMediaSummary(item, t, language)}
                      last={index === items.length - 1}
                      onPress={() => router.push({ pathname: '/moderation/media/object', params: { key: item.key } })}
                    />
                  </ListGroupCell>
                )}
                ListFooterComponent={
                  items.length > 0 ? <FeedFooter style={{ marginTop: tokens.space[4], marginHorizontal: GUTTER }} {...feedFooterProps(source)} endLabel={t('moderation.mediaEnd')} /> : undefined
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