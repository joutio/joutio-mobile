import { contentOfPages } from '@joutio/client/core'
import { formatNumber } from '@joutio/client/core/i18n'
import { bugSummary, MODERATION_QUEUE_SORTS, useBugReportsScreen, type ModerationQueueSort } from '@joutio/client/moderation'
import { useMemo, useState } from 'react'
import { View } from 'react-native'
import {
  Button,
  CheckCircleIcon,
  DragToLoadMore,
  EmptyState,
  FeedFooter,
  ListGroupCell,
  ListRow,
  ListSummary,
  Screen,
  Skeleton,
  TabFlashList,
  TabsScrollView,
  tokens,
  WarningCircleIcon,
} from '@/design-system'
import { errorText } from '@/lib/errors'
import { useLanguage, useT } from '@/lib/i18n'
import { SortSheet } from '@/shared/components/sort-sheet'
import { router } from '@/shared/navigation/router'
import { feedFooterProps, pagedQuery } from '@/shared/utils/paging'

const GUTTER = tokens.space[5]

/** Les bugs à traiter, ou traités, dans l'ordre choisi. */
function Bugs({
  list,
  closed,
  sort,
  onSort,
}: {
  list: ReturnType<typeof useBugReportsScreen>
  closed: boolean
  /** Libellé du tri choisi. */
  sort: string
  onSort: () => void
}) {
  const t = useT()
  const language = useLanguage()
  // Un échec de chargement ou de rafraîchissement remplace la liste ; seul l'échec de la page suivante la garde.
  const failed = list.isError && !list.isFetchNextPageError
  // Un bug traité entre deux pages décale la suite : une seule ligne par bug.
  const bugs = useMemo(
    () => (failed ? [] : [...new Map(contentOfPages(list.data?.pages, (page) => page.bugs).map((bug) => [bug.bugId, bug])).values()]),
    [list.data, failed],
  )
  const total = list.data?.pages[0]?.bugs.totalElements ?? 0
  const header =
    bugs.length > 0 ? (
      <ListSummary
        style={{ paddingHorizontal: GUTTER, paddingBottom: tokens.space[4] }}
        count={t(total > 1 ? 'moderation.bugsMany' : 'moderation.bugsOne', { count: formatNumber(total, language) })}
        sort={sort}
        onSort={onSort}
      />
    ) : list.isPending ? (
      <View accessible accessibilityLabel={t('common.loading')} style={{ gap: tokens.space[3], paddingHorizontal: GUTTER }}>
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} shape="row" style={{ height: 64 }} />
        ))}
      </View>
    ) : null
  const emptyState = list.isPending ? null : failed ? (
    <EmptyState
      style={{ paddingHorizontal: GUTTER }}
      icon={WarningCircleIcon}
      title={t('moderation.bugsError')}
      description={errorText(list.error)}
      action={
        <Button loading={list.isRefetching} onPress={() => void list.refetch()}>
          {t('common.retry')}
        </Button>
      }
    />
  ) : (
    <EmptyState style={{ paddingHorizontal: GUTTER }} icon={CheckCircleIcon} title={t(closed ? 'moderation.bugsNoneClosed' : 'moderation.todoEmptyTitle')} />
  )
  return (
    <DragToLoadMore enabled={Boolean(list.hasNextPage) && !list.isFetchNextPageError} loading={list.isFetchingNextPage} onLoadMore={() => list.fetchNextPage()}>
      <TabFlashList
        data={bugs}
        keyExtractor={(bug) => bug.bugId}
        extraData={bugs}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }}
        ListHeaderComponent={header}
        ListEmptyComponent={emptyState}
        renderItem={({ item, index }) => (
          <ListGroupCell surface="surface" first={index === 0} last={index === bugs.length - 1} style={{ marginHorizontal: GUTTER }}>
            <ListRow
              label={item.description}
              truncate
              sub={bugSummary(item, t, language)}
              control="chevron"
              onPress={() => router.push({ pathname: '/moderation/bugs/[id]', params: { id: item.bugId } })}
              last={index === bugs.length - 1}
            />
          </ListGroupCell>
        )}
        ListFooterComponent={
          bugs.length > 0 ? (
            <FeedFooter style={{ marginTop: tokens.space[4], marginHorizontal: GUTTER }} {...feedFooterProps(pagedQuery(list, (page) => page.bugs))} endLabel={t('moderation.bugsEnd')} />
          ) : null
        }
      />
    </DragToLoadMore>
  )
}

/** Modération › Bugs (`moderation.md` § 9) : les bugs signalés, à traiter ou traités. */
export function BugReportsScreen() {
  const t = useT()
  const [sort, setSort] = useState<ModerationQueueSort>('RECENT')
  const [sortOpen, setSortOpen] = useState(false)
  const open = useBugReportsScreen({ sort, closed: false })
  const closed = useBugReportsScreen({ sort, closed: true })
  const sorting = { sort: t(MODERATION_QUEUE_SORTS.find(({ value }) => value === sort)?.label ?? 'social.sortRecent'), onSort: () => setSortOpen(true) }
  return (
    <Screen scroll={false} title={t('moderation.bugs')} back={t('moderation.title')} onBack={() => router.back()}>
      <TabsScrollView
        label={t('moderation.bugs')}
        initialValue="open"
        onRefresh={() => Promise.all([open.refetch(), closed.refetch()])}
        pages={[
          { value: 'open', label: t('workshop.todo'), badge: open.data?.pages[0]?.waiting, content: <Bugs list={open} closed={false} {...sorting} /> },
          { value: 'closed', label: t('moderation.bugsClosed'), content: <Bugs list={closed} closed {...sorting} /> },
        ]}
      />
      <SortSheet open={sortOpen} onClose={() => setSortOpen(false)} sorts={MODERATION_QUEUE_SORTS} value={sort} onChange={setSort} />
    </Screen>
  )
}
