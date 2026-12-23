import { router } from '@/shared/navigation/router'
import { useMemo, useState } from 'react'
import { FlatList, View } from 'react-native'
import {
  DragToLoadMore,
  LoadMoreScrollView,
  Button,
  CrownSimpleIcon,
  EmptyState,
  FeedFooter,
  IconButton,
  ListGroup,
  ListGroupCell,
  ListRow,
  MobileSheet,
  MobileTopBar,
  RadioGroup,
  Screen,
  SectionHeader,
  Skeleton,
  SlidersHorizontalIcon,
  Text,
  TitleRow,
  tokens,
  useGuardedRefresh,
  WarningCircleIcon,
  tabBarScrollInsets,
  useTabBarInset,
} from '@/design-system'
import { contentOfPages } from '@joutio/client/core'
import { useTitlesScreen, type TitleItem, type TitlesFilters } from '@joutio/client/player'
import { MASTERY_TIERS, type MasteryTier } from '@joutio/client/topics'
import { useWearTitle } from '@/features/topic/hooks/use-topic'
import { tierLabel } from '@/features/topic/lib/format'
import { feedFooterProps, loadMoreOptions, pagedQuery } from '@/shared/utils/paging'
import { titleLabel } from '../lib/format'
import { t, useLanguage, useT } from '@/lib/i18n'

const GUTTER = tokens.space[5]

type Sort = NonNullable<TitlesFilters['sort']>
const SORTS: readonly { value: Sort; label: 'titles.sortRecent' | 'titles.sortOldest' }[] = [
  { value: 'RECENT', label: 'titles.sortRecent' },
  { value: 'OLDEST', label: 'titles.sortOldest' },
]

const countLabel = (count: number) => t(count > 1 ? 'titles.countMany' : 'titles.countOne', { count })

const sameTitle = (a: { topicId: string; tier: string }, b: { topicId: string; tier: string } | null | undefined) =>
  b != null && a.topicId === b.topicId && a.tier === b.tier

/**
 * Tous les titres (`titres.md`) : liste à plat des titres débloqués, paginée par le serveur, filtre par rang et tri par
 * date de déblocage.
 */
export function TitlesScreen() {
  const t = useT()
  const language = useLanguage()
  // Fin de liste au-dessus de la tab bar native iOS (`useTabBarInset`).
  const tabInset = useTabBarInset()
  const [tier, setTier] = useState<MasteryTier>()
  const [sort, setSort] = useState<Sort>('RECENT')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const titles = useTitlesScreen({ tier, sort })
  const wear = useWearTitle()
  const items = useMemo(() => contentOfPages(titles.data?.pages, (page) => page.titles), [titles.data])
  const first = titles.data?.pages[0]
  const equipped = first?.equipped ?? null
  const count = first?.titles.totalElements ?? 0
  const source = pagedQuery(titles)
  const { refreshing, refresh } = useGuardedRefresh(() => titles.refetch())
  const filtered = tier !== undefined || sort !== 'RECENT'
  const failed = titles.isError && !titles.isFetchNextPageError
  // Le filtre reste offert dès qu'un titre existe, même si le rang choisi n'en a aucun.
  const hasTitles = filtered || count > 0
  const reset = () => {
    setTier(undefined)
    setSort('RECENT')
  }

  const header = (
    <View>
      <MobileTopBar variant="inline" back={t('nav.profile')} onBack={() => router.back()} title={t('titles.title')} />
      {hasTitles && !failed && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: tokens.space[3],
            paddingHorizontal: GUTTER,
            paddingTop: tokens.space[2],
            paddingBottom: tokens.space[3],
          }}
        >
          <View style={{ flex: 1 }} />
          <IconButton
            icon={SlidersHorizontalIcon}
            label={t('titles.filter')}
            variant="gray"
            tone="neutral"
            badge={filtered ? 'dot' : undefined}
            onPress={() => setFiltersOpen(true)}
          />
        </View>
      )}
    </View>
  )

  const empty = () => {
    if (titles.isPending)
      return (
        <View style={{ gap: tokens.space[3] }}>
          <Skeleton shape="row" />
          <Skeleton shape="row" />
          <Skeleton shape="row" />
        </View>
      )
    if (failed)
      return (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('profile.titlesError')}
          description={t('home.errorText')}
          action={
            <Button style={{ alignSelf: 'center' }} loading={titles.isRefetching} onPress={() => void titles.refetch()}>
              {t('callback.retry')}
            </Button>
          }
        />
      )
    if (!hasTitles) return <EmptyState icon={CrownSimpleIcon} title={t('profile.noTitlesTitle')} description={t('profile.noTitlesText')} />
    return (
      <EmptyState
        icon={CrownSimpleIcon}
        title={t('titles.noRank')}
        action={
          <Button variant="gray" tone="neutral" style={{ alignSelf: 'center' }} onPress={reset}>
            {t('topics.reset')}
          </Button>
        }
      />
    )
  }

  return (
    <Screen
      inTabs
      scroll={false}
      header={header}
      overlay={
        <MobileSheet
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          title={t('titles.filter')}
          action={
            <Button variant="plain" size="S" onPress={reset}>
              {t('topics.reset')}
            </Button>
          }
          footer={
            <Button full onPress={() => setFiltersOpen(false)}>
              {t('titles.show', { count: countLabel(count) })}
            </Button>
          }
        >
          <View style={{ gap: tokens.space[6] }}>
            <View style={{ gap: tokens.space[4] }}>
              <SectionHeader title={t('titles.sort')} />
              <RadioGroup label={t('titles.sort')}>
                <ListGroup>
                  {SORTS.map((option, index) => (
                    <ListRow
                      key={option.value}
                      label={t(option.label)}
                      control="radio"
                      on={sort === option.value}
                      onToggle={() => setSort(option.value)}
                      last={index === SORTS.length - 1}
                    />
                  ))}
                </ListGroup>
              </RadioGroup>
            </View>
            <View style={{ gap: tokens.space[4] }}>
              <SectionHeader title={t('titles.rank')} />
              <RadioGroup label={t('titles.rank')}>
                <ListGroup>
                  {[undefined, ...MASTERY_TIERS].map((item, index) => (
                    <ListRow
                      key={item ?? 'all'}
                      label={item ? tierLabel(item) : t('titles.allRanks')}
                      control="radio"
                      on={tier === item}
                      onToggle={() => setTier(item)}
                      last={index === MASTERY_TIERS.length}
                    />
                  ))}
                </ListGroup>
              </RadioGroup>
            </View>
          </View>
        </MobileSheet>
      }
    >
      <DragToLoadMore {...loadMoreOptions(source)}>
        <FlatList
          data={items}
          renderScrollComponent={(props) => <LoadMoreScrollView {...props} />}
          refreshing={refreshing}
          onRefresh={refresh}
          keyExtractor={(title) => `${title.topicId}:${title.tier}`}
          {...tabBarScrollInsets(tabInset)}
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: GUTTER,
            paddingTop: tokens.space[2],
            paddingBottom: tokens.space[7],
          }}
          ListHeaderComponent={
            <View style={{ paddingBottom: tokens.space[4] }}>
              <Text variant="callout" color="muted">
                {countLabel(count)}
              </Text>
            </View>
          }
          ListEmptyComponent={empty()}
          renderItem={({ item, index }) => (
            <TitleLine title={item} first={index === 0} last={index === items.length - 1} equipped={equipped} wear={wear} language={language} />
          )}
          ListFooterComponent={
            items.length > 0 ? <FeedFooter style={{ marginTop: tokens.space[4] }} {...feedFooterProps(source)} endLabel={t('titles.end')} /> : undefined
          }
        />
      </DragToLoadMore>
    </Screen>
  )
}

/** Une ligne de la liste à plat, dans la carte (`surface`) qui réunit les titres. */
function TitleLine({
  title,
  first,
  last,
  equipped,
  wear,
  language,
}: {
  title: TitleItem
  first: boolean
  last: boolean
  equipped: { topicId: string; tier: string } | null
  wear: ReturnType<typeof useWearTitle>
  language: ReturnType<typeof useLanguage>
}) {
  const worn = sameTitle(title, equipped)
  return (
    <ListGroupCell surface="surface" first={first} last={last}>
      <TitleRow
        tier={title.tier}
        title={titleLabel(title, language)}
        topic={title.topic?.name}
        worn={worn}
        wearing={sameTitle(title, wear.wearing)}
        disabled={wear.isPending}
        onWear={() => wear.mutate(worn ? null : { topicId: title.topicId, tier: title.tier })}
        last={last}
      />
    </ListGroupCell>
  )
}
