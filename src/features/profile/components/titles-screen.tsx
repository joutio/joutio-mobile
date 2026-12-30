import { router } from '@/shared/navigation/router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { FlatList, View } from 'react-native'
import {
  PullToRefresh,
  DragToLoadMore,
  LoadMoreScrollView,
  Button,
  CrownSimpleIcon,
  EmptyState,
  LargeTitleSpacer,
  MagnifyingGlassIcon,
  FeedFooter,
  ListGroup,
  ListGroupCell,
  ListRow,
  ListSummary,
  MobileSheet,
  RadioGroup,
  Screen,
  SectionHeader,
  Skeleton,
  TitleRow,
  tokens,
  WarningCircleIcon,
} from '@/design-system'
import { contentOfPages } from '@joutio/client/core'
import { useTitlesScreen, type TitleItem, type TitlesFilters } from '@joutio/client/player'
import { MASTERY_TIERS, type MasteryTier } from '@joutio/client/topics'
import { useWearTitle } from '@/features/topic/hooks/use-topic'
import { tierLabel } from '@/features/topic/lib/format'
import { useDebounced } from '@/shared/hooks/use-debounced'
import { feedFooterProps, loadMoreOptions, pagedQuery } from '@/shared/utils/paging'
import { titleLabel } from '../lib/format'
import { t, useLanguage, useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'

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
 * Tous les titres (`titres.md`) : liste à plat des titres débloqués, paginée par le serveur, recherche dans la barre du haut,
 * filtre par rang et tri par date de déblocage.
 */
export function TitlesScreen() {
  const t = useT()
  const language = useLanguage()
  const list = useRef<FlatList<TitleItem>>(null)
  const [typed, setTyped] = useState('')
  const q = useDebounced(typed.trim())
  const [tier, setTier] = useState<MasteryTier>()
  const [sort, setSort] = useState<Sort>('RECENT')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const titles = useTitlesScreen({ ...(q && { q }), tier, sort })
  const wear = useWearTitle()
  const failed = titles.isError && !titles.isFetchNextPageError
  const items = useMemo(() => (failed ? [] : contentOfPages(titles.data?.pages, (page) => page.titles)), [titles.data, failed])
  const first = titles.data?.pages[0]
  const equipped = first?.equipped ?? null
  const count = failed ? 0 : (first?.titles.totalElements ?? 0)
  const source = pagedQuery(titles)
  const filters = tier === undefined ? 0 : 1
  // Sans aucun titre débloqué, il n'y a rien à chercher ni à filtrer ; la page d'une recherche effacée ne le dit pas encore.
  const none = titles.isSuccess && !titles.isPlaceholderData && typed === '' && q === '' && filters === 0 && count === 0

  // Comme Sujets : un changement ramène en haut tout de suite, puis à l'arrivée des nouveaux résultats.
  const backToTop = useRef(false)
  useEffect(() => {
    backToTop.current = true
    list.current?.scrollToOffset({ offset: 0, animated: false })
  }, [q, tier, sort])
  useEffect(() => {
    if (!backToTop.current || titles.isPlaceholderData || titles.isPending) return
    backToTop.current = false
    list.current?.scrollToOffset({ offset: 0, animated: false })
  }, [titles.data, titles.isPlaceholderData, titles.isPending])

  const reset = () => {
    setTier(undefined)
    setSort('RECENT')
  }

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
          description={errorText(titles.error)}
          action={
            <Button style={{ alignSelf: 'center' }} loading={titles.isRefetching} onPress={() => void titles.refetch()}>
              {t('callback.retry')}
            </Button>
          }
        />
      )
    if (none) return <EmptyState icon={CrownSimpleIcon} title={t('profile.noTitlesTitle')} description={t('profile.noTitlesText')} />
    return (
      <EmptyState
        icon={MagnifyingGlassIcon}
        title={t('titles.notFound')}
        description={t('titles.notFoundText')}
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
  }

  return (
    <Screen
      scroll={false}
      title={t('titles.title')}
      back={t('nav.profile')}
      onBack={() => router.back()}
      search={
        none
          ? undefined
          : {
              value: typed,
              onChange: setTyped,
              placeholder: t('titles.search'),
              label: t('titles.searchLabel'),
              filter: { label: t('workshop.sortAndFilter'), badge: filters, onPress: () => setFiltersOpen(true) },
            }
      }
      overlay={
        <MobileSheet
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          title={t('workshop.sortAndFilter')}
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
          </View>
        </MobileSheet>
      }
    >
      <PullToRefresh onRefresh={() => titles.refetch()}>
        {(pull) => (
          <DragToLoadMore {...loadMoreOptions(source)}>
            <FlatList
              ref={list}
              data={items}
              renderScrollComponent={(props) => <LoadMoreScrollView {...props} />}
              {...pull}
              keyExtractor={(title) => `${title.topicId}:${title.tier}`}
              contentContainerStyle={{
                flexGrow: 1,
                paddingHorizontal: GUTTER,
                paddingTop: tokens.space[3],
                paddingBottom: tokens.space[7],
              }}
              keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled"
              ListHeaderComponent={
                <>
                  <LargeTitleSpacer />
                  {!none && (
                    <ListSummary
                      style={{ paddingBottom: tokens.space[2] }}
                      count={countLabel(count)}
                      sort={t(SORTS.find((option) => option.value === sort)!.label)}
                      filters={filters}
                      onSort={() => setFiltersOpen(true)}
                    />
                  )}
                </>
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
        )}
      </PullToRefresh>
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
        wearing={(worn && wear.takingOff) || sameTitle(title, wear.wearing)}
        disabled={wear.isPending}
        onWear={() => wear.mutate(worn ? null : { topicId: title.topicId, tier: title.tier })}
        last={last}
      />
    </ListGroupCell>
  )
}
