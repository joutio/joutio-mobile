import { useLocalSearchParams } from 'expo-router'
import { router } from '@/shared/navigation/router'
import { useSessionScreen } from '@joutio/client/account'
import { contentOfPages } from '@joutio/client/core'
import { QUESTION_CHOICES } from '@joutio/client/game'
import { useApproveQuestion, useModerationScreen, type ModerationQuestionItem, type ModerationSort, type WorkshopQuestionView } from '@joutio/client/workshop'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import {
  Button,
  CheckCircleIcon,
  EmptyState,
  FeedFooter,
  ListGroup,
  ListRow,
  ListSummary,
  ModerationCard,
  ProhibitIcon,
  Screen,
  Skeleton,
  DragToLoadMore,
  TabLoadMoreScrollView,
  TabsScrollView,
  Text,
  tokens,
  WarningIcon,
} from '@/design-system'
import { useWorkshopCommand } from '../hooks/use-authoring'
import { openQuestionEditor } from './questions-screen'
import { clientSource, feedFooterProps, loadMoreOptions, pagedQuery } from '@/shared/utils/paging'
import { SortSheet, type SortOption } from '@/shared/components/sort-sheet'
import { questionsLabel, reasonsLabel, reportsLabel, useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'

const PAGE_SIZE = 20
const PAGE = { flexGrow: 1, gap: tokens.space[3], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }
type Tab = 'pending' | 'reports'

const SORTS: readonly SortOption<ModerationSort>[] = [
  { value: 'RECENT', label: 'workshop.sortRecent' },
  { value: 'OLDEST', label: 'workshop.sortOldest' },
]

const answersOf = (question: WorkshopQuestionView) => QUESTION_CHOICES.map((choice) => question.answers[choice] ?? '')

/**
 * Modération (`creation.md` § 1, `ModerationScreen`) : À valider et Signalements, balayables, onglets collés en haut.
 * Approuver retire la question de la file, Rejeter demande un motif, Modifier ouvre l'éditeur. Signalements : une ligne
 * par question signalée, qui ouvre ses Signalements. Un même tri ordonne les deux files. Réservée à qui gère le sujet
 * (Mon sujet n'y mène que lui).
 */
export function ModerationScreen() {
  const t = useT()
  const params = useLocalSearchParams<{ id: string; name?: string; tab?: string }>()
  const topicId = params.id
  const pseudonym = useSessionScreen().data?.player?.pseudonym
  const [sort, setSort] = useState<ModerationSort>('RECENT')
  const [sortOpen, setSortOpen] = useState(false)
  const moderation = useModerationScreen(topicId, sort)
  const approveQuestion = useApproveQuestion()
  const approve = useWorkshopCommand({ success: 'workshop.approved', error: 'workshop.approveError' })
  // La carte en cours d'approbation, pour son indicateur.
  const [approving, setApproving] = useState<string>()
  const [tab, setTab] = useState<Tab>(params.tab === 'reports' ? 'reports' : 'pending')
  useEffect(() => {
    if (params.tab === 'reports') setTab('reports')
  }, [params.tab])
  const [reportPages, setReportPages] = useState(1)

  const first = moderation.data?.pages[0]
  const pending = contentOfPages(moderation.data?.pages, (page) => page.pending)
  const pendingTotal = first?.pending.totalElements ?? 0
  const reported = first?.reported ?? []
  const shownReports = reported.slice(0, reportPages * PAGE_SIZE)
  const pendingSource = pagedQuery(moderation, (page) => page.pending)
  const reportSource = clientSource(reportPages, setReportPages, reported.length - shownReports.length)
  const author = (item: ModerationQuestionItem) => (item.mine ? (pseudonym ?? t('mobile.authoring.me')) : t('workshop.roleWriter'))
  const summary = (total: number) => (
    <ListSummary
      count={questionsLabel(t, total)}
      sort={t(sort === 'OLDEST' ? 'workshop.sortOldest' : 'workshop.sortRecent')}
      onSort={() => setSortOpen(true)}
    />
  )
  const loading = (
    <View style={{ gap: tokens.space[3] }}>
      <Skeleton shape="card" />
      <Skeleton shape="card" />
    </View>
  )

  const pendingPage = (
    <DragToLoadMore {...loadMoreOptions(pendingSource)}>
      <TabLoadMoreScrollView contentContainerStyle={PAGE}>
        {moderation.isPending ? (
          loading
        ) : pending.length === 0 ? (
          <EmptyState icon={CheckCircleIcon} title={t('workshop.nothingToValidate')} description={t('workshop.nothingToValidateText')} />
        ) : (
          <>
            {summary(pendingTotal)}
            {pending.map((item) => {
              const { questionId } = item.question
              const busy = approve.pending && approving === questionId ? 'approve' : undefined
              return (
                <ModerationCard
                  key={questionId}
                  author={author(item)}
                  question={item.question.text}
                  answers={answersOf(item.question)}
                  correct={QUESTION_CHOICES.indexOf(item.correctAnswer)}
                  busy={busy}
                  onApprove={() => {
                    setApproving(questionId)
                    approve.run(() => approveQuestion.mutateAsync({ path: { questionId } }))
                  }}
                  onReject={() => router.push({ pathname: '/workshop/[id]/reject/[questionId]', params: { id: topicId, questionId } })}
                  onEdit={() => openQuestionEditor(topicId, questionId)}
                />
              )
            })}
            <FeedFooter {...feedFooterProps(pendingSource)} endLabel={t('workshop.validateEnd')} />
          </>
        )}
      </TabLoadMoreScrollView>
    </DragToLoadMore>
  )

  const reportsPage = (
    <DragToLoadMore {...loadMoreOptions(reportSource)}>
      <TabLoadMoreScrollView contentContainerStyle={PAGE}>
        {moderation.isPending ? (
          loading
        ) : reported.length === 0 ? (
          <EmptyState icon={CheckCircleIcon} title={t('workshop.noReport')} description={t('workshop.noReportText')} />
        ) : (
          <>
            {summary(reported.length)}
            <ListGroup surface="surface">
              {shownReports.map((item, index) => (
                <ListRow
                  key={item.questionId}
                  icon={item.suspended ? ProhibitIcon : WarningIcon}
                  label={item.text}
                  sub={(() => {
                    const rest = `${reasonsLabel(
                      t,
                      item.reasons.map((entry) => entry.reason),
                    )} · ${reportsLabel(t, item.openReports)}`
                    return item.suspended ? t('workshop.suspendedPrefix', { rest }) : rest
                  })()}
                  control="chevron"
                  onPress={() =>
                    router.push({
                      pathname: '/workshop/[id]/reports/[questionId]',
                      params: { id: topicId, questionId: item.questionId, name: params.name ?? '' },
                    })
                  }
                  last={index === shownReports.length - 1}
                />
              ))}
            </ListGroup>
            <FeedFooter {...feedFooterProps(reportSource)} endLabel={t('workshop.reportsEnd')} />
          </>
        )}
      </TabLoadMoreScrollView>
    </DragToLoadMore>
  )

  if (moderation.isError && !first)
    return (
      <Screen title={t('workshop.moderation')} back={t('pending.topic')} onBack={() => router.back()}>
        <Text>{t('workshop.moderationUnavailable')}</Text>
        <Text color="muted">{errorText(moderation.error)}</Text>
        <Button onPress={() => void moderation.refetch()}>{t('callback.retry')}</Button>
      </Screen>
    )

  return (
    <Screen scroll={false} title={t('workshop.moderation')} back={t('pending.topic')} onBack={() => router.back()}>
      <View style={{ flex: 1 }}>
        <TabsScrollView<Tab>
          label={t('workshop.moderation')}
          value={tab}
          onChange={setTab}
          scrollToTopPill={false}
          onRefresh={() => moderation.refetch()}
          pages={[
            { value: 'pending', label: t('workshop.toValidate'), badge: pendingTotal, content: pendingPage },
            { value: 'reports', label: t('workshop.reportsTab'), badge: reported.length, content: reportsPage },
          ]}
        />
      </View>
      <SortSheet open={sortOpen} onClose={() => setSortOpen(false)} sorts={SORTS} value={sort} onChange={setSort} />
    </Screen>
  )
}
