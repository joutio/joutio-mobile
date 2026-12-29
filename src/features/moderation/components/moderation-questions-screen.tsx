import { contentOfPages } from '@joutio/client/core'
import {
  MODERATION_QUESTION_FILTERS,
  MODERATION_QUESTION_SORTS,
  moderationQuestionSummary,
  useModerationQuestionsScreen,
  type ModerationQuestionFilter,
  type ModerationQuestionSort,
  type StaffQuestionItem,
} from '@joutio/client/moderation'
import { FlashList, type FlashListRef } from '@shopify/flash-list'
import { useEffect, useMemo, useRef, useState } from 'react'
import { View } from 'react-native'
import { useSharedValue } from 'react-native-reanimated'
import {
  ArrowsDownUpIcon,
  Button,
  CheckCircleIcon,
  Chip,
  DragToLoadMore,
  EmptyState,
  FeedFooter,
  LargeTitleSpacer,
  ListGroup,
  ListGroupCell,
  ListRow,
  LoadMoreScrollView,
  MobileSheet,
  ProhibitIcon,
  PullToRefresh,
  RadioGroup,
  Screen,
  ScrollToTopPill,
  Skeleton,
  Text,
  tokens,
  useLargeTitleHeight,
  useTheme,
  useTitleRoom,
  WarningCircleIcon,
  WarningIcon,
} from '@/design-system'
import { errorText } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { feedFooterProps, loadMoreOptions, pagedQuery } from '@/shared/utils/paging'

const GUTTER = tokens.space[5]

const iconOf = ({ status, openReports }: StaffQuestionItem) => (status === 'SUSPENDED' ? ProhibitIcon : openReports > 0 ? WarningIcon : CheckCircleIcon)

/** Huit lignes en squelette, dans la carte de la liste. */
function Loading() {
  const t = useT()
  return (
    <View accessible accessibilityLabel={t('common.loading')} style={{ paddingHorizontal: GUTTER }}>
      <ListGroup surface="surface">
        {Array.from({ length: 8 }, (_, index) => (
          <View key={index} style={{ minHeight: 64, justifyContent: 'center', gap: tokens.space[3], paddingHorizontal: tokens.space[5], paddingVertical: tokens.space[3] }}>
            <Skeleton width="80%" />
            <Skeleton width="55%" />
          </View>
        ))}
      </ListGroup>
    </View>
  )
}

/** Modération › Questions (`moderation.md` § 4) : les questions signalées de tous les sujets, à traiter ou traitées. */
export function ModerationQuestionsScreen() {
  const t = useT()
  const { colors } = useTheme()
  const list = useRef<FlashListRef<StaffQuestionItem>>(null)
  const [filter, setFilter] = useState<ModerationQuestionFilter>('todo')
  const [sort, setSort] = useState<ModerationQuestionSort>('RECENT_REPORT')
  const [sheetOpen, setSheetOpen] = useState(false)
  // Défilement de la liste, publié par `LoadMoreScrollView` : il pilote le grand titre et la pastille.
  const offset = useSharedValue(0)
  const titleRoom = useTitleRoom(useLargeTitleHeight())

  const questions = useModerationQuestionsScreen({ ...MODERATION_QUESTION_FILTERS.find(({ value }) => value === filter)?.query, sort })
  const source = pagedQuery(questions)

  // Comme Sujets : un changement ramène en haut tout de suite, puis à l'arrivée des nouveaux résultats.
  const backToTop = useRef(false)
  useEffect(() => {
    backToTop.current = true
    list.current?.scrollToOffset({ offset: 0, animated: false })
  }, [filter, sort])
  useEffect(() => {
    if (!backToTop.current || questions.isPlaceholderData || questions.isPending) return
    backToTop.current = false
    list.current?.scrollToOffset({ offset: 0, animated: false })
  }, [questions.data, questions.isPlaceholderData, questions.isPending])

  // Un échec de chargement ou de rafraîchissement remplace la liste ; seul l'échec de la page suivante la garde.
  const failed = questions.isError && !questions.isFetchNextPageError
  // Une question signalée entre deux pages remonte dans l'ordre et peut revenir : une seule ligne par question.
  const items = useMemo(
    () => (failed ? [] : [...new Map(contentOfPages(questions.data?.pages, (page) => page).map((item) => [item.questionId, item])).values()]),
    [questions.data, failed],
  )
  const count = failed ? 0 : (questions.data?.pages[0]?.totalElements ?? 0)
  const sortLabel = t(MODERATION_QUESTION_SORTS.find(({ value }) => value === sort)?.label ?? 'moderation.sortRecentReport')
  const todo = filter === 'todo'

  const listHeader = (
    <View style={{ gap: tokens.space[3], paddingBottom: tokens.space[4] }}>
      <LargeTitleSpacer />
      <View style={{ flexDirection: 'row', paddingHorizontal: GUTTER, gap: tokens.space[3] }}>
        {MODERATION_QUESTION_FILTERS.map(({ value, label }) => (
          <Chip key={value} selected={filter === value} onPress={() => setFilter(value)}>
            {t(label)}
          </Chip>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: tokens.space[3], paddingHorizontal: GUTTER }}>
        <Text variant="callout" color="muted">
          {t(count > 1 ? 'workshop.questionsMany' : 'workshop.questionsOne', { count })}
        </Text>
        <Chip icon={ArrowsDownUpIcon} onPress={() => setSheetOpen(true)}>
          {sortLabel}
        </Chip>
      </View>
    </View>
  )

  const emptyState = questions.isPending ? (
    <Loading />
  ) : failed ? (
    <EmptyState
      icon={WarningCircleIcon}
      title={t('workshop.questionsError')}
      description={errorText(questions.error)}
      action={
        <Button style={{ alignSelf: 'center' }} loading={questions.isRefetching} onPress={() => void questions.refetch()}>
          {t('common.retry')}
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={CheckCircleIcon}
      title={t(todo ? 'moderation.todoEmptyTitle' : 'moderation.questionsHandledTitle')}
      description={t(todo ? 'moderation.questionsTodoText' : 'moderation.questionsHandledText')}
    />
  )

  return (
    <Screen
      scroll={false}
      title={t('workshop.questions')}
      back={t('moderation.title')}
      onBack={() => router.back()}
      scrollY={offset}
      overlay={
        <MobileSheet open={sheetOpen} onClose={() => setSheetOpen(false)} title={t('topics.sortBy')}>
          <ListGroup>
            <RadioGroup label={t('topics.sortBy')}>
              {MODERATION_QUESTION_SORTS.map(({ value, label }, index) => (
                <ListRow
                  key={value}
                  label={t(label)}
                  control="radio"
                  on={sort === value}
                  onToggle={() => {
                    setSort(value)
                    setSheetOpen(false)
                  }}
                  last={index === MODERATION_QUESTION_SORTS.length - 1}
                />
              ))}
            </RadioGroup>
          </ListGroup>
        </MobileSheet>
      }
    >
      <View style={{ flex: 1 }}>
        <PullToRefresh onRefresh={() => questions.refetch()}>
          {(pull) => (
            <DragToLoadMore {...loadMoreOptions(source)}>
              <FlashList
                ref={list}
                renderScrollComponent={LoadMoreScrollView}
                // Activé par défaut en v2 : à un nouveau tri, il garderait en vue la question affichée avant, au lieu du haut.
                maintainVisibleContentPosition={{ disabled: true }}
                {...pull}
                style={{ flex: 1, backgroundColor: colors.bg }}
                data={items}
                // La dernière ligne porte les coins bas de la carte : une page ajoutée la fait changer.
                extraData={items}
                keyExtractor={(item) => item.questionId}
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
                      icon={iconOf(item)}
                      label={item.text}
                      sub={moderationQuestionSummary(item, t)}
                      control="chevron"
                      onPress={() => router.push({ pathname: '/moderation/questions/[questionId]', params: { questionId: item.questionId, filter, sort } })}
                      last={index === items.length - 1}
                    />
                  </ListGroupCell>
                )}
                ListFooterComponent={
                  items.length > 0 ? <FeedFooter style={{ marginTop: tokens.space[4], marginHorizontal: GUTTER }} {...feedFooterProps(source)} endLabel={t('workshop.questionsEnd')} /> : undefined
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
