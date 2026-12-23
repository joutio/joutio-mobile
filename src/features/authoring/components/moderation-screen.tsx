import { useLocalSearchParams } from 'expo-router'
import { router } from '@/shared/navigation/router'
import { zodResolver } from '@hookform/resolvers/zod'
import { useSessionScreen } from '@joutio/client/account'
import { contentOfPages } from '@joutio/client/core'
import { QUESTION_CHOICES } from '@joutio/client/game'
import {
  rejectQuestionSchema,
  useApproveQuestion,
  useModerationScreen,
  useRejectQuestion,
  MAX_REJECT,
  type ModerationQuestionItem,
  type WorkshopQuestionView,
} from '@joutio/client/workshop'
import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { View } from 'react-native'
import {
  Button,
  CheckCircleIcon,
  EmptyState,
  FeedFooter,
  Field,
  ListGroup,
  ListRow,
  MobileSheet,
  MobileTopBar,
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
import { reasonsLabel, reportsLabel, useT } from '@/lib/i18n'

const PAGE_SIZE = 20
const PAGE = { gap: tokens.space[3], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }
type Tab = 'pending' | 'reports'
type Decision = { questionId: string; kind: 'approve' | 'reject' }

const answersOf = (question: WorkshopQuestionView) => QUESTION_CHOICES.map((choice) => question.answers[choice] ?? '')

/**
 * Modération (`creation.md` § 1, `ModerationScreen`) : À valider et Signalements, balayables, onglets collés en haut.
 * Approuver retire la question de la file, Rejeter demande un motif, Modifier ouvre l'éditeur. Signalements : une ligne
 * par question signalée, qui ouvre ses Signalements. Réservée à qui gère le sujet (Mon sujet n'y mène que lui).
 */
export function ModerationScreen() {
  const t = useT()
  const params = useLocalSearchParams<{ id: string; name?: string; tab?: string }>()
  const topicId = params.id
  const pseudonym = useSessionScreen().data?.player?.pseudonym
  const moderation = useModerationScreen(topicId)
  const approveQuestion = useApproveQuestion()
  const rejectQuestion = useRejectQuestion()
  const approve = useWorkshopCommand({ success: 'workshop.approved', error: 'workshop.approveError' })
  const reject = useWorkshopCommand({ success: 'workshop.rejected', error: 'workshop.rejectError' })
  // La carte en cours de décision, pour son indicateur.
  const [deciding, setDeciding] = useState<Decision>()
  const [tab, setTab] = useState<Tab>(params.tab === 'reports' ? 'reports' : 'pending')
  useEffect(() => {
    if (params.tab === 'reports') setTab('reports')
  }, [params.tab])
  const [rejecting, setRejecting] = useState<ModerationQuestionItem>()
  const rejectForm = useForm({ resolver: zodResolver(rejectQuestionSchema), mode: 'onChange', defaultValues: { reason: '' } })
  const [reportPages, setReportPages] = useState(1)

  const first = moderation.data?.pages[0]
  const pending = contentOfPages(moderation.data?.pages, (page) => page.pending)
  const pendingTotal = first?.pending.totalElements ?? 0
  const reported = first?.reported ?? []
  const shownReports = reported.slice(0, reportPages * PAGE_SIZE)
  const pendingSource = pagedQuery(moderation)
  const reportSource = clientSource(reportPages, setReportPages, shownReports.length < reported.length)
  const author = (item: ModerationQuestionItem) => (item.mine ? (pseudonym ?? t('mobile.authoring.me')) : t('workshop.roleWriter'))
  const decide = (decision: Decision, work: () => Promise<unknown>, command: typeof approve, then?: () => void) => {
    setDeciding(decision)
    command.run(work, then)
  }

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
            {pending.map((item) => {
              const { questionId } = item.question
              const busy = (approve.pending || reject.pending) && deciding?.questionId === questionId ? deciding.kind : undefined
              return (
                <ModerationCard
                  key={questionId}
                  author={author(item)}
                  question={item.question.text}
                  answers={answersOf(item.question)}
                  correct={QUESTION_CHOICES.indexOf(item.correctAnswer)}
                  busy={busy}
                  onApprove={() => decide({ questionId, kind: 'approve' }, () => approveQuestion.mutateAsync({ path: { questionId } }), approve)}
                  onReject={() => {
                    rejectForm.reset()
                    setRejecting(item)
                  }}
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
      <Screen header={<MobileTopBar variant="inline" title={t('workshop.moderation')} back={t('pending.topic')} onBack={() => router.back()} />}>
        <Text>{t('workshop.moderationUnavailable')}</Text>
        <Button onPress={() => void moderation.refetch()}>{t('callback.retry')}</Button>
      </Screen>
    )

  return (
    <Screen
      scroll={false}
      header={<MobileTopBar variant="inline" back={t('pending.topic')} onBack={() => router.back()} title={t('workshop.moderation')} />}
      overlay={
        <>
          <MobileSheet
            open={rejecting !== undefined}
            onClose={() => setRejecting(undefined)}
            title={t('workshop.rejectTitle')}
            footer={
              <Button
                full
                variant="tinted"
                tone="destructive"
                disabled={!rejectForm.formState.isValid}
                loading={reject.pending}
                onPress={() =>
                  void rejectForm.handleSubmit(({ reason }) => {
                    if (!rejecting) return
                    const { questionId } = rejecting.question
                    decide(
                      { questionId, kind: 'reject' },
                      () => rejectQuestion.mutateAsync({ path: { questionId }, body: { reason } }),
                      reject,
                      () => setRejecting(undefined),
                    )
                  })()
                }
              >
                {t('workshop.reject')}
              </Button>
            }
          >
            <Controller
              control={rejectForm.control}
              name="reason"
              render={({ field }) => (
                <Field
                  label={t('workshop.rejectReason')}
                  placeholder={t('workshop.rejectPlaceholder')}
                  multiline
                  value={field.value}
                  maxLength={MAX_REJECT}
                  counter={t('mobile.authoring.counter', { count: field.value.length, max: MAX_REJECT })}
                  onChangeText={field.onChange}
                />
              )}
            />
          </MobileSheet>
        </>
      }
    >
      <View style={{ flex: 1 }}>
        <TabsScrollView<Tab>
          label={t('workshop.moderation')}
          value={tab}
          onChange={setTab}
          scrollToTopPill={false}
          onRefresh={() => moderation.refetch()}
          pages={[
            { value: 'pending', label: t('workshop.toValidate', { count: pendingTotal }), content: pendingPage },
            { value: 'reports', label: t('workshop.reportsTab', { count: reported.length }), content: reportsPage },
          ]}
        />
      </View>
    </Screen>
  )
}
