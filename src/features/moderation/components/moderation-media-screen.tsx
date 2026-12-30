import { contentOfPages } from '@joutio/client/core'
import {
  NO_STAFF_MEDIA_FILTER,
  STAFF_MEDIA_SORTS,
  staffMediaDate,
  staffMediaFilterCount,
  staffMediaLabel,
  staffMediaPurge,
  staffMediaPurgeable,
  staffMediaQuery,
  staffMediaSize,
  staffMediaUnused,
  usePurgeStaffMedia,
  useStaffMediaScreen,
  useStaffMediaStats,
  type StaffMediaItem,
  type StaffMediaSort,
} from '@joutio/client/moderation'
import { FlashList, type FlashListRef } from '@shopify/flash-list'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { useSharedValue } from 'react-native-reanimated'
import {
  Button,
  DragToLoadMore,
  EmptyState,
  FeedFooter,
  ImagesIcon,
  LargeTitleSpacer,
  ListSummary,
  LoadMoreScrollView,
  MagnifyingGlassIcon,
  MediaTile,
  MobileSheet,
  PullToRefresh,
  Screen,
  ScrollToTopPill,
  showDialog,
  Skeleton,
  toast,
  tokens,
  TrashIcon,
  useLargeTitleHeight,
  useTheme,
  useTitleRoom,
  WarningCircleIcon,
} from '@/design-system'
import { errorText, toastError } from '@/lib/errors'
import { useLanguage, useT } from '@/lib/i18n'
import { useDebounced } from '@/shared/hooks/use-debounced'
import { router } from '@/shared/navigation/router'
import { feedFooterProps, loadMoreOptions, pagedQuery } from '@/shared/utils/paging'
import { pageSizeFor, TILE_GAP_X, TILE_GAP_Y, TILE_GUTTER, tileGrid } from '@/shared/utils/tile-grid'
import { MediaFiltersForm } from './media-filters-form'

const DEFAULT_SORT: StaffMediaSort = 'RECENT'

function Loading({ columns, tile }: { columns: number; tile: number }) {
  const t = useT()
  const { radius } = useTheme()
  return (
    <View
      accessible
      accessibilityLabel={t('common.loading')}
      style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: TILE_GAP_X, rowGap: TILE_GAP_Y, paddingHorizontal: TILE_GUTTER }}
    >
      {Array.from({ length: columns * 4 }, (_, index) => (
        <View key={index} style={{ width: tile, gap: tokens.space[3] }}>
          <Skeleton shape="card" style={{ width: tile, height: tile, borderRadius: radius.md }} />
          <Skeleton width="70%" />
        </View>
      ))}
    </View>
  )
}

/** Modération › Médias (`moderation.md` § 7) : toutes les images stockées ; recherche, filtres et tri se cumulent. */
export function ModerationMediaScreen() {
  const t = useT()
  const language = useLanguage()
  const { colors } = useTheme()
  const { width } = useWindowDimensions()
  const { columns, tile, offsetOf } = tileGrid(width)
  const list = useRef<FlashListRef<StaffMediaItem>>(null)
  const [typed, setTyped] = useState('')
  const q = useDebounced(typed.trim())
  const [filter, setFilter] = useState(NO_STAFF_MEDIA_FILTER)
  const [sort, setSort] = useState<StaffMediaSort>(DEFAULT_SORT)
  const [sheetOpen, setSheetOpen] = useState(false)
  // Défilement de la liste, publié par `LoadMoreScrollView` : il pilote le grand titre et la pastille.
  const offset = useSharedValue(0)
  const titleRoom = useTitleRoom(useLargeTitleHeight())

  const media = useStaffMediaScreen({ ...(q && { q }), ...staffMediaQuery(filter), sort, size: pageSizeFor(columns) })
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
  // Un envoi entre deux pages décale la suivante : une seule vignette par image.
  const items = useMemo(
    () => (failed ? [] : [...new Map(contentOfPages(media.data?.pages, (page) => page.media).map((image) => [image.key, image])).values()]),
    [media.data, failed],
  )
  const count = failed ? 0 : (media.data?.pages[0]?.media.totalElements ?? 0)
  const sortLabel = t(STAFF_MEDIA_SORTS.find(({ value }) => value === sort)?.label ?? 'moderation.mediaSortRecent')
  const countLabel = t(count > 1 ? 'moderation.mediaMany' : 'moderation.mediaOne', { count })
  const active = staffMediaFilterCount(filter)
  const storage = useStaffMediaStats().data
  const purgeable = storage ? staffMediaPurgeable(storage) : 0
  const purge = usePurgeStaffMedia()
  const purging = staffMediaPurge(purgeable, t)
  const confirmPurge = () =>
    showDialog({
      title: purging.title,
      message: purging.message,
      tone: 'danger',
      icon: TrashIcon,
      actions: [
        {
          label: purging.confirm,
          tone: 'destructive',
          onPress: () => purge.mutate(undefined, { onSuccess: () => toast.success(purging.done), onError: (error) => toastError(error) }),
        },
        { label: t('topic.cancel'), variant: 'plain' },
      ],
    })
  const reset = () => {
    setFilter(NO_STAFF_MEDIA_FILTER)
    setSort(DEFAULT_SORT)
  }

  const listHeader = (
    <View style={{ paddingBottom: tokens.space[4] }}>
      <LargeTitleSpacer />
      <ListSummary count={countLabel} sort={sortLabel} filters={active} onSort={() => setSheetOpen(true)} style={{ paddingHorizontal: TILE_GUTTER }} />
    </View>
  )

  const emptyState = media.isPending ? (
    <Loading columns={columns} tile={tile} />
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
      search={{
        value: typed,
        onChange: setTyped,
        placeholder: t('moderation.mediaSearch'),
        label: t('moderation.mediaSearchLabel'),
        filter: { label: t('workshop.sortAndFilter'), badge: active, onPress: () => setSheetOpen(true) },
      }}
      bottomBar={
        purgeable > 0 ? (
          <View style={{ paddingHorizontal: tokens.space[5], paddingVertical: tokens.space[3] }}>
            <Button full size="L" variant="tinted" tone="destructive" icon={TrashIcon} loading={purge.isPending} onPress={confirmPurge}>
              {purging.action}
            </Button>
          </View>
        ) : undefined
      }
      overlay={
        <MobileSheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          title={t('workshop.sortAndFilter')}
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
                key={columns}
                ref={list}
                renderScrollComponent={LoadMoreScrollView}
                // Activé par défaut en v2 : à un nouveau tri, il garderait en vue l'image affichée avant, au lieu du haut.
                maintainVisibleContentPosition={{ disabled: true }}
                {...pull}
                style={{ flex: 1, backgroundColor: colors.bg }}
                data={items}
                // Une vignette dit la date ou la taille, selon le tri.
                extraData={sort}
                keyExtractor={(item) => item.key}
                numColumns={columns}
                contentContainerStyle={{ flexGrow: 1, paddingTop: tokens.space[3], paddingBottom: tokens.space[7] + titleRoom.extra }}
                onLayout={titleRoom.onLayout}
                onContentSizeChange={titleRoom.onContentSizeChange}
                showsVerticalScrollIndicator={false}
                keyboardDismissMode="on-drag"
                keyboardShouldPersistTaps="handled"
                ListHeaderComponent={listHeader}
                ListEmptyComponent={emptyState}
                renderItem={({ item, index }) => (
                  <View style={{ paddingLeft: offsetOf(index), paddingBottom: TILE_GAP_Y }}>
                    <MediaTile
                      style={{ width: tile }}
                      src={item.url}
                      label={staffMediaLabel(item, t)}
                      sub={sort === 'HEAVIEST' ? staffMediaSize(item.sizeBytes, t, language) : staffMediaDate(item, language)}
                      unused={staffMediaUnused(item)}
                      onPress={() => router.push({ pathname: '/moderation/media/object', params: { key: item.key } })}
                    />
                  </View>
                )}
                ListFooterComponent={
                  items.length > 0 ? (
                    <FeedFooter style={{ marginHorizontal: TILE_GUTTER }} {...feedFooterProps(source)} endLabel={t('moderation.mediaEnd')} />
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
