import PagerView, { type PagerViewRef } from '@expo/ui/community/pager-view'
import { useLocalSearchParams } from 'expo-router'
import { router } from '@/shared/navigation/router'
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { View } from 'react-native'
import {
  Button,
  CheckCircleIcon,
  ClockCounterClockwiseIcon,
  EmptyState,
  FlagIcon,
  MobileTopBar,
  PencilSimpleIcon,
  PersistentSheet,
  Pill,
  ProhibitIcon,
  QuestionBlock,
  Screen,
  Segmented,
  showDialog,
  Skeleton,
  Text,
  tokens,
  useTheme,
  WarningCircleIcon,
  type AnswerCardProps,
  type Detent,
} from '@/design-system'
import { topicName } from '@/shared/utils/topic-name'
import {
  contentFor,
  contentsOf,
  QUESTION_CHOICES,
  reasonCounts,
  snapshotDiffers,
  type OwnerQuestionReport,
  type QuestionEditorView,
  type ReportedQuestion,
  type ReportSnapshot,
} from '@joutio/client/authoring'
import { useDismissReports, useMyTopic, useReportQueue, useTopicQuestions } from '../hooks/use-authoring'
import { openQuestionEditor, questionNumber } from './questions-screen'
import { LANGUAGE_NAME, REASON_LABEL, currentLanguage, formatDate, t, useT } from '@/lib/i18n'

type Version = 'current' | 'reported'

export interface QuestionReportsRouteParams {
  id: string
  questionId: string
  /** Signalement mis en avant (ouverture depuis une notification). */
  highlight?: string
  /** `notifications` : le retour nomme la boîte de réception. */
  from?: string
  name?: string
  [key: string]: string | undefined
}

/** « 28 oct. » dans la langue courante. */
const shortDate = (value: string) => formatDate(new Date(value), currentLanguage(), { day: 'numeric', month: 'short' })

/** Contenu signalé et langue de la partie où il a été signalé. */
interface ReportedVersion {
  snapshot: ReportSnapshot
  language: OwnerQuestionReport['language']
}

/** Le signalement montre un contenu qui diffère de la question actuelle, comparé dans la langue de sa partie. */
const differs = (question: QuestionEditorView, report: OwnerQuestionReport) =>
  Boolean(report.snapshot) && snapshotDiffers(question, report.snapshot, report.language ?? undefined)

/** Contenu signalé à comparer : celui du signalement ciblé, sinon du plus récent qui diffère de la question actuelle. */
function reportedVersion(item: ReportedQuestion, highlight?: string): ReportedVersion | undefined {
  const targeted = item.reports.find((report) => report.reportId === highlight)
  const report = targeted && differs(item.question, targeted) ? targeted : item.reports.find((candidate) => differs(item.question, candidate))
  if (!report?.snapshot) return undefined
  return { snapshot: report.snapshot, language: report.language }
}

/** Réponses dans l'ordre A–D, la bonne marquée, sans interaction (`QuestionBlock` du duel). */
function cardsOf(answers: readonly { choice: string; text: string }[], correct: string | null): (AnswerCardProps & { key: string })[] {
  return QUESTION_CHOICES.map((choice) => ({
    key: choice,
    label: answers.find((answer) => answer.choice === choice)?.text ?? '',
    state: choice === correct ? 'correct' : 'rest',
  }))
}

/** Historique en une ligne, à la place d'une liste de signalements clos (« Déjà signalée 2 fois · corrigée le 28 oct. »). */
function historyLine(item: ReportedQuestion, open: boolean): string | undefined {
  const history = item.history
  if (!history) return undefined
  const resolved = history.lastStatus === 'RESOLVED'
  const outcome = history.lastReviewedAt
    ? t(resolved ? 'workshop.historyResolved' : 'workshop.historyDismissed', { date: shortDate(history.lastReviewedAt) })
    : t(resolved ? 'workshop.historyResolvedNoDate' : 'workshop.historyDismissedNoDate')
  if (!open) return `${outcome.charAt(0).toUpperCase()}${outcome.slice(1)}`
  return t('workshop.historyCount', { count: history.closedCount, last: outcome })
}

const QuestionPage = memo(function QuestionPage({
  question,
  number,
  reported,
  peek,
}: {
  question: QuestionEditorView
  number: number
  reported: ReportedVersion | undefined
  peek: number
}) {
  const t = useT()
  const { colors } = useTheme()
  const content = contentFor(question, 'fr') ?? question.contents[0]
  const snapshot = reported?.snapshot
  const reportedContents = snapshot ? contentsOf(snapshot.contents) : []
  const reportedContent = reportedContents.find((entry) => entry.language === reported?.language) ?? reportedContents[0]
  const text = reportedContent?.text ?? content?.text ?? ''
  const cards = useMemo(
    () => (snapshot ? cardsOf(reportedContent?.answers ?? [], snapshot.correctAnswer) : cardsOf(content?.answers ?? [], question.correctAnswer)),
    [snapshot, reportedContent, content, question.correctAnswer],
  )
  return (
    <View style={{ flex: 1, gap: tokens.space[3], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: peek + tokens.space[3] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: tokens.space[2] }}>
        <Text variant="headline">{number > 0 ? t('workshop.questionNumber', { number }) : t('workshop.question')}</Text>
        {question.status === 'SUSPENDED' ? (
          <Pill tone="suspended" icon={ProhibitIcon}>
            {t('workshop.suspended')}
          </Pill>
        ) : question.status === 'APPROVED' ? (
          <Pill tone="correct" icon={CheckCircleIcon}>
            {t('workshop.inPlay')}
          </Pill>
        ) : (
          <Pill tone="pending">{t('mobile.authoring.outOfPlay')}</Pill>
        )}
      </View>
      <View style={{ flex: 1, minHeight: 0 }}>
        <QuestionBlock
          text={text}
          image={(snapshot ? snapshot.imageUrl : question.imageUrl) ?? undefined}
          imageAlt={content?.imageAlt ?? ''}
          layout="2x2"
          answers={cards}
          notchColor={colors.bg}
        />
      </View>
    </View>
  )
})

function ReportCard({ report, highlighted }: { report: OwnerQuestionReport; highlighted: boolean }) {
  const t = useT()
  const { colors, radius } = useTheme()
  return (
    <View
      accessibilityLabel={highlighted ? t('workshop.reportFromNotification') : undefined}
      style={{
        gap: tokens.space[2],
        padding: tokens.space[4],
        borderRadius: radius.lg,
        backgroundColor: colors.raised,
        borderWidth: highlighted ? 2 : 0,
        borderColor: colors.accent,
      }}
    >
      {highlighted && (
        <Text variant="caption" weight="600" color="accentInk">
          {t('workshop.reportFromNotification')}
        </Text>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[1] }}>
        {report.reasons.map((reason) => (
          <Pill key={reason} tone="wrong">
            {t(REASON_LABEL[reason])}
          </Pill>
        ))}
      </View>
      {report.comment ? <Text>{`« ${report.comment} »`}</Text> : <Text color="muted">{t('workshop.noComment')}</Text>}
      <Text variant="caption" color="muted">
        {`${report.language ? `${LANGUAGE_NAME[report.language] ?? report.language} · ` : ''}${shortDate(report.createdAt)}`}
      </Text>
    </View>
  )
}

/**
 * Signalements d'un sujet, en file de tri (`creation.md`, Signalements d'une question) : la question en plein écran,
 * telle que les joueurs la voient (Actuelle / Signalée), et ses signalements anonymes dans une `PersistentSheet` (feuille native à crans). On
 * balaie entre les questions ; après « Clore », la suivante arrive. Écran de tâche, hors onglets ; le retour revient
 * à l'écran d'origine (Modération ou Notifications).
 */
export function QuestionReportsScreen() {
  const t = useT()
  const params = useLocalSearchParams<QuestionReportsRouteParams>()
  const { colors } = useTheme()
  const topicId = params.id
  const workshop = useMyTopic(topicId)
  const queue = useReportQueue(topicId)
  const questions = useTopicQuestions(topicId)
  const dismiss = useDismissReports(topicId)
  const pager = useRef<PagerViewRef>(null)
  const [current, setCurrent] = useState(params.questionId)
  const [detent, setDetent] = useState<Detent>(params.highlight ? 'half' : 'peek')
  const [version, setVersion] = useState<Version>('current')
  const [peek, setPeek] = useState(200)
  // Dernière position connue : une question traitée sort de la file, la suivante prend sa place.
  const lastIndex = useRef(0)

  const items = useMemo(() => queue.data ?? [], [queue.data])
  const found = items.findIndex((item) => item.question.questionId === current)
  const index = found >= 0 ? found : Math.min(lastIndex.current, Math.max(0, items.length - 1))
  if (found >= 0) lastIndex.current = found
  const item = items[index]
  const name = workshop.topic ? topicName(workshop.topic.names) : (params.name ?? '')
  const back = params.from === 'notifications' ? t('home.notifications') : t('workshop.moderation')
  const position = items.length > 1 ? ` · ${t('common.countOf', { index: index + 1, total: items.length })}` : ''

  // La question affichée suit la file : après une clôture, elle reprend la suivante.
  useEffect(() => {
    if (item && item.question.questionId !== current) setCurrent(item.question.questionId)
  }, [item, current])

  const select = (next: number) => {
    const target = items[next]
    if (!target || target.question.questionId === current) return
    setCurrent(target.question.questionId)
    setVersion('current')
    setDetent('peek')
  }

  const header = <MobileTopBar variant="inline" back={back} onBack={() => router.back()} title={t('workshop.reports')} subtitle={`${name}${position}`} />

  if (queue.isPending || workshop.isPending)
    return (
      <Screen header={header} contentStyle={{ gap: tokens.space[3], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2] }}>
        <Skeleton shape="card" />
        <Skeleton shape="row" />
        <Skeleton shape="row" />
      </Screen>
    )
  if (queue.isError || workshop.isError || !workshop.permissions?.canManage)
    return (
      <Screen header={header}>
        <EmptyState
          icon={WarningCircleIcon}
          title={t('mobile.authoring.reportsUnavailable')}
          description={t('mobile.authoring.reportsUnavailableText')}
          action={
            <Button
              style={{ alignSelf: 'center' }}
              onPress={() => {
                void queue.refetch()
                void workshop.refetch()
              }}
            >
              {t('callback.retry')}
            </Button>
          }
        />
      </Screen>
    )
  if (!item)
    return (
      <Screen header={header}>
        <EmptyState
          icon={CheckCircleIcon}
          title={t('workshop.allDone')}
          description={t('mobile.authoring.allHandledText')}
          action={
            <Button style={{ alignSelf: 'center' }} onPress={() => router.back()}>
              {t('topic.back')}
            </Button>
          }
        />
      </Screen>
    )

  const open = item.reports
  const counts = reasonCounts(open)
  const history = historyLine(item, open.length > 0)
  const reported = reportedVersion(item, params.highlight)
  const number = questions.data ? questionNumber(questions.data, item.question.questionId) : 0

  return (
    <Screen
      scroll={false}
      header={
        <>
          {header}
          {reported && (
            <View style={{ paddingHorizontal: tokens.space[5], paddingTop: tokens.space[1], paddingBottom: tokens.space[2] }}>
              <Segmented<Version>
                label={t('workshop.version')}
                value={version}
                onChange={setVersion}
                options={[
                  { value: 'current', label: t('workshop.versionCurrent') },
                  { value: 'reported', label: t('workshop.versionReported') },
                ]}
              />
            </View>
          )}
        </>
      }
      contentStyle={{ paddingBottom: 0 }}
    >
      <View style={{ flex: 1 }}>
        <PagerView
          // La file change (question traitée) : le pager repart sur la question courante.
          key={items.map((entry) => entry.question.questionId).join('|')}
          ref={pager}
          style={{ flex: 1 }}
          initialPage={index}
          onPageSelected={(event) => select(event.nativeEvent.position)}
        >
          {items.map((entry) => (
            <View key={entry.question.questionId} style={{ flex: 1 }}>
              <QuestionPage
                question={entry.question}
                number={questions.data ? questionNumber(questions.data, entry.question.questionId) : 0}
                reported={entry === item && version === 'reported' ? reported : undefined}
                peek={peek}
              />
            </View>
          ))}
        </PagerView>
        <PersistentSheet
          label={t('workshop.reportsOfQuestion')}
          detent={detent}
          onDetentChange={setDetent}
          onPeekHeight={setPeek}
          locked={open.length === 0}
          header={
            <View style={{ gap: tokens.space[2] }}>
              <Text variant="headline">
                {open.length > 0 ? t(open.length > 1 ? 'workshop.openMany' : 'workshop.openOne', { count: open.length }) : t('workshop.reportsDone')}
              </Text>
              {history && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] }}>
                  <ClockCounterClockwiseIcon size={14} color={colors.muted} />
                  <Text variant="caption" color="muted">
                    {history}
                  </Text>
                </View>
              )}
              {counts.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[1] }}>
                  {counts.map(([reason, count]) => (
                    <Pill key={reason} tone="wrong">
                      {t('common.labelCount', { label: t(REASON_LABEL[reason]), count })}
                    </Pill>
                  ))}
                </View>
              )}
            </View>
          }
          footer={
            open.length > 0 ? (
              <View style={{ flexDirection: 'row', gap: tokens.space[2] }}>
                <Button
                  style={{ flex: 1 }}
                  full
                  variant="gray"
                  tone="neutral"
                  onPress={() =>
                    showDialog({
                      title: open.length > 1 ? t('workshop.closeTitleMany', { count: open.length }) : t('workshop.closeTitleOne'),
                      message: t('workshop.closeText'),
                      icon: CheckCircleIcon,
                      actions: [
                        { label: t('workshop.closeConfirm'), onPress: () => dismiss.mutate(item.question.questionId) },
                        { label: t('topic.cancel'), variant: 'plain' },
                      ],
                    })
                  }
                >
                  {t('workshop.close')}
                </Button>
                <Button style={{ flex: 1 }} full icon={PencilSimpleIcon} onPress={() => openQuestionEditor(topicId, number, item.question.questionId, true)}>
                  {t('settings.bannerEdit')}
                </Button>
              </View>
            ) : undefined
          }
        >
          {open.map((report) => (
            <ReportCard key={report.reportId} report={report} highlighted={report.reportId === params.highlight} />
          ))}
          {params.from === 'notifications' && (
            <Button
              variant="plain"
              icon={FlagIcon}
              onPress={() => router.push({ pathname: '/workshop/[id]/moderation', params: { id: topicId, tab: 'reports' } })}
            >
              {t('mobile.authoring.allTopicReports')}
            </Button>
          )}
        </PersistentSheet>
      </View>
    </Screen>
  )
}
