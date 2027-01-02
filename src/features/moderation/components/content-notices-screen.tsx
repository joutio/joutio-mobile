import { contentOfPages } from '@joutio/client/core'
import { formatNumber } from '@joutio/client/core/i18n'
import { MODERATION_QUEUE_SORTS, noticeCategoryLabel, noticeSummary, useContentNoticesScreen, type ContentNoticeItem, type ModerationQueueSort } from '@joutio/client/moderation'
import { useLocalSearchParams } from 'expo-router'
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
import { NoticeVisual } from './notice-visual'

const GUTTER = tokens.space[5]

function Notice({ notice, topicId, last }: { notice: ContentNoticeItem; topicId?: string; last: boolean }) {
  const t = useT()
  const language = useLanguage()
  return (
    <ListRow
      leading={topicId ? undefined : <NoticeVisual topic={notice.topic} />}
      label={noticeCategoryLabel(notice.category, t)}
      sub={noticeSummary(notice, { inTopic: topicId !== undefined }, t, language)}
      control="chevron"
      onPress={() => router.push({ pathname: '/moderation/notices/[id]', params: { id: notice.noticeId, ...(topicId && { topicId }) } })}
      last={last}
    />
  )
}

/** Les signalements à traiter, ou décidés, dans l'ordre choisi. */
function Notices({
  list,
  decided,
  topicId,
  sort,
  onSort,
}: {
  list: ReturnType<typeof useContentNoticesScreen>
  decided: boolean
  topicId?: string
  /** Libellé du tri choisi. */
  sort: string
  onSort: () => void
}) {
  const t = useT()
  const language = useLanguage()
  // Un échec de chargement ou de rafraîchissement remplace la liste ; seul l'échec de la page suivante la garde.
  const failed = list.isError && !list.isFetchNextPageError
  // Un signalement décidé entre deux pages décale la suite : une seule ligne par signalement.
  const notices = useMemo(
    () => (failed ? [] : [...new Map(contentOfPages(list.data?.pages, (page) => page.notices).map((item) => [item.noticeId, item])).values()]),
    [list.data, failed],
  )
  const total = list.data?.pages[0]?.notices.totalElements ?? 0
  const header =
    notices.length > 0 ? (
      <ListSummary
        style={{ paddingHorizontal: GUTTER, paddingBottom: tokens.space[4] }}
        count={t(total > 1 ? 'moderation.noticesMany' : 'moderation.noticesOne', { count: formatNumber(total, language) })}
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
      title={t('moderation.noticesError')}
      description={errorText(list.error)}
      action={
        <Button loading={list.isRefetching} onPress={() => void list.refetch()}>
          {t('common.retry')}
        </Button>
      }
    />
  ) : (
    <EmptyState style={{ paddingHorizontal: GUTTER }} icon={CheckCircleIcon} title={t(decided ? 'moderation.noDecision' : 'moderation.todoEmptyTitle')} />
  )
  return (
    <DragToLoadMore enabled={Boolean(list.hasNextPage) && !list.isFetchNextPageError} loading={list.isFetchingNextPage} onLoadMore={() => list.fetchNextPage()}>
      <TabFlashList
        data={notices}
        keyExtractor={(notice) => notice.noticeId}
        extraData={notices}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }}
        ListHeaderComponent={header}
        ListEmptyComponent={emptyState}
        renderItem={({ item, index }) => (
          <ListGroupCell surface="surface" first={index === 0} last={index === notices.length - 1} style={{ marginHorizontal: GUTTER }}>
            <Notice notice={item} topicId={topicId} last={index === notices.length - 1} />
          </ListGroupCell>
        )}
        ListFooterComponent={
          notices.length > 0 ? (
            <FeedFooter style={{ marginTop: tokens.space[4], marginHorizontal: GUTTER }} {...feedFooterProps(pagedQuery(list, (page) => page.notices))} endLabel={t('workshop.reportsEnd')} />
          ) : null
        }
      />
    </DragToLoadMore>
  )
}

/**
 * Modération › Contenus (`moderation.md` § 6) : les contenus signalés comme illicites, à traiter ou décidés, lus par leur motif. La
 * même liste sert à un seul sujet (`topicId`), ouverte depuis Mon sujet.
 */
export function ContentNoticesScreen() {
  const t = useT()
  const { topicId } = useLocalSearchParams<{ topicId?: string }>()
  const [sort, setSort] = useState<ModerationQueueSort>('RECENT')
  const [sortOpen, setSortOpen] = useState(false)
  const of = { ...(topicId && { topicId }), sort }
  const open = useContentNoticesScreen({ ...of, decided: false })
  const decided = useContentNoticesScreen({ ...of, decided: true })
  const first = open.data?.pages[0]
  const title = t(topicId ? 'workshop.reports' : 'moderation.notices')
  const sorting = { sort: t(MODERATION_QUEUE_SORTS.find(({ value }) => value === sort)?.label ?? 'social.sortRecent'), onSort: () => setSortOpen(true) }
  return (
    <Screen scroll={false} title={title} subtitle={first?.topic?.name} back={t(topicId ? 'workshop.topic' : 'moderation.title')} onBack={() => router.back()}>
      <TabsScrollView
        label={title}
        initialValue="open"
        onRefresh={() => Promise.all([open.refetch(), decided.refetch()])}
        pages={[
          { value: 'open', label: t('workshop.todo'), badge: first?.waiting, content: <Notices list={open} decided={false} topicId={topicId} {...sorting} /> },
          { value: 'decided', label: t('moderation.noticeDecided'), content: <Notices list={decided} decided topicId={topicId} {...sorting} /> },
        ]}
      />
      <SortSheet open={sortOpen} onClose={() => setSortOpen(false)} sorts={MODERATION_QUEUE_SORTS} value={sort} onChange={setSort} />
    </Screen>
  )
}
