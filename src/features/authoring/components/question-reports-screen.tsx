import PagerView, { type PagerViewRef } from '@expo/ui/community/pager-view'
import { useLocalSearchParams } from 'expo-router'
import { router } from '@/shared/navigation/router'
import { memo, useMemo, useRef, useState } from 'react'
import { View } from 'react-native'
import {
  Button,
  CheckCircleIcon,
  ClockCounterClockwiseIcon,
  EmptyState,
  FlagIcon,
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
import { QUESTION_CHOICES, type QuestionChoice } from '@joutio/client/game'
import {
  useCloseQuestionReports,
  useQuestionReportsScreen,
  type OpenReportItem,
  type QuestionReportsScreen as QuestionReportsData,
  type WorkshopQuestionView,
} from '@joutio/client/workshop'
import { useWorkshopCommand } from '../hooks/use-authoring'
import { openQuestionEditor } from './questions-screen'
import { LANGUAGE_NAME, REASON_LABEL, currentLanguage, formatDate, t, useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'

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

/** Pages lues de part et d'autre de la question affichée ; les autres attendent leur tour (squelette). */
const NEIGHBOURS = 1

/** « 28 oct. » dans la langue courante. */
const shortDate = (value: string) => formatDate(new Date(value), currentLanguage(), { day: 'numeric', month: 'short' })

/** Réponses dans l'ordre A–D, la bonne marquée, sans interaction (`QuestionBlock` du duel). */
function cardsOf(question: WorkshopQuestionView, correct: QuestionChoice): (AnswerCardProps & { key: string })[] {
  return QUESTION_CHOICES.map((choice) => ({ key: choice, label: question.answers[choice] ?? '', state: choice === correct ? 'correct' : 'rest' }))
}

/** Historique en une ligne, à la place d'une liste de signalements clos (« Déjà signalée 2 fois · corrigée le 28 oct. »). */
function historyLine(history: QuestionReportsData['history'], open: boolean): string | undefined {
  if (!history) return undefined
  const resolved = history.lastOutcome === 'RESOLVED'
  const outcome = t(resolved ? 'workshop.historyResolved' : 'workshop.historyDismissed', { date: shortDate(history.lastReviewedAt) })
  if (!open) return `${outcome.charAt(0).toUpperCase()}${outcome.slice(1)}`
  return t('workshop.historyCount', { count: history.closedCount, last: outcome })
}

/** La question telle que les joueurs la voient : actuelle, ou telle que signalée (`reported`). */
const QuestionPage = memo(function QuestionPage({ screen, version, peek }: { screen: QuestionReportsData; version: Version; peek: number }) {
  const t = useT()
  const { colors } = useTheme()
  const shown = version === 'reported' && screen.reported ? screen.reported : { question: screen.question, correctAnswer: screen.correctAnswer }
  const cards = useMemo(() => cardsOf(shown.question, shown.correctAnswer), [shown.question, shown.correctAnswer])
  return (
    <View style={{ flex: 1, gap: tokens.space[3], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: peek + tokens.space[3] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: tokens.space[2] }}>
        <Text variant="headline">{t('workshop.question')}</Text>
        {screen.suspended ? (
          <Pill tone="suspended" icon={ProhibitIcon}>
            {t('workshop.suspended')}
          </Pill>
        ) : (
          <Pill tone="correct" icon={CheckCircleIcon}>
            {t('workshop.inPlay')}
          </Pill>
        )}
      </View>
      <View style={{ flex: 1, minHeight: 0 }}>
        <QuestionBlock
          text={shown.question.text}
          image={shown.question.imageUrl ?? undefined}
          imageAlt={shown.question.imageAlt ?? ''}
          layout="2x2"
          answers={cards}
          notchColor={colors.bg}
        />
      </View>
    </View>
  )
})

/** Une page de la file : l'écran de sa question, lu quand elle est proche de la page affichée. */
function QueuePage({ topicId, questionId, near, version, peek }: { topicId: string; questionId: string; near: boolean; version: Version; peek: number }) {
  if (!near) return <PageSkeleton />
  return <LoadedQueuePage topicId={topicId} questionId={questionId} version={version} peek={peek} />
}

function LoadedQueuePage({ topicId, questionId, version, peek }: { topicId: string; questionId: string; version: Version; peek: number }) {
  const screen = useQuestionReportsScreen(topicId, questionId).data
  if (!screen) return <PageSkeleton />
  return <QuestionPage screen={screen} version={version} peek={peek} />
}

function PageSkeleton() {
  return (
    <View style={{ gap: tokens.space[3], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2] }}>
      <Skeleton shape="card" />
      <Skeleton shape="row" />
      <Skeleton shape="row" />
    </View>
  )
}

function ReportCard({ report, highlighted }: { report: OpenReportItem; highlighted: boolean }) {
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
        {`${LANGUAGE_NAME[report.language]} · ${shortDate(report.createdAt)}`}
      </Text>
    </View>
  )
}

/**
 * Signalements d'un sujet, en file de tri (`creation.md`, Signalements d'une question ; `QuestionReportsScreen`) : la
 * question en plein écran, telle que les joueurs la voient (Actuelle / Signalée), et ses signalements anonymes dans une
 * `PersistentSheet` (feuille native à crans). On balaie entre les questions de la file (`queue`) ; après « Clore », la
 * suivante arrive. Écran de tâche, hors onglets ; le retour revient à l'écran d'origine (Modération ou Notifications).
 */
export function QuestionReportsScreen() {
  const t = useT()
  const params = useLocalSearchParams<QuestionReportsRouteParams>()
  const { colors } = useTheme()
  const topicId = params.id
  const [current, setCurrent] = useState(params.questionId)
  const screen = useQuestionReportsScreen(topicId, current)
  const closeReports = useCloseQuestionReports()
  const close = useWorkshopCommand({ success: 'workshop.reportsClosed', error: 'workshop.reportsCloseError' })
  const pager = useRef<PagerViewRef>(null)
  const [detent, setDetent] = useState<Detent>(params.highlight ? 'half' : 'peek')
  const [version, setVersion] = useState<Version>('current')
  const [peek, setPeek] = useState(200)
  // Toute la file a été traitée ici : plus rien à trier.
  const [allDone, setAllDone] = useState(false)
  // Pendant la lecture d'une autre question, l'écran précédent reste affiché (et sa file avec lui).
  const data = screen.data
  const queue = data?.queue ?? []

  const index = Math.max(0, queue.indexOf(current))
  const name = data?.topic.name ?? params.name ?? ''
  const back = params.from === 'notifications' ? t('home.notifications') : t('workshop.moderation')
  const position = queue.length > 1 ? ` · ${t('common.countOf', { index: index + 1, total: queue.length })}` : ''

  const select = (next: number) => {
    const target = queue[next]
    if (!target || target === current) return
    setCurrent(target)
    setVersion('current')
    setDetent('peek')
  }

  /** « Clore sans modifier » : les signalements ouverts sont écartés, la question suivante de la file arrive. */
  const dismiss = () => {
    const next = queue[index + 1] ?? queue[index - 1]
    close.run(
      () => closeReports.mutateAsync({ path: { questionId: current }, body: { outcome: 'DISMISSED', note: null } }),
      () => {
        if (!next) return setAllDone(true)
        setCurrent(next)
        setVersion('current')
        setDetent('peek')
      },
    )
  }

  // Un pager et sa feuille : rien ne défile d'un bloc, le titre reste dans la barre.
  const largeTitle = { title: t('workshop.reports'), subtitle: `${name}${position}`, back, onBack: () => router.back(), compact: true }

  if (allDone)
    return (
      <Screen largeTitle={largeTitle}>
        <EmptyState
          icon={CheckCircleIcon}
          title={t('workshop.allDone')}
          description={t('workshop.allDoneText')}
          action={
            <Button style={{ alignSelf: 'center' }} onPress={() => router.back()}>
              {t('topic.back')}
            </Button>
          }
        />
      </Screen>
    )
  if (!data && screen.isError)
    return (
      <Screen largeTitle={largeTitle}>
        <EmptyState
          icon={WarningCircleIcon}
          title={t('workshop.reportsUnavailable')}
          description={errorText(screen.error)}
          action={
            <Button style={{ alignSelf: 'center' }} onPress={() => void screen.refetch()}>
              {t('callback.retry')}
            </Button>
          }
        />
      </Screen>
    )
  if (!data)
    return (
      <Screen largeTitle={largeTitle} contentStyle={{ gap: tokens.space[3], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2] }}>
        <Skeleton shape="card" />
        <Skeleton shape="row" />
        <Skeleton shape="row" />
      </Screen>
    )

  const open = data.open
  const history = historyLine(data.history, open.length > 0)
  // La question peut ne plus être dans la file (rien d'ouvert) : elle s'affiche seule.
  const pages = queue.includes(current) ? queue : [current]

  return (
    <Screen
      scroll={false}
      largeTitle={largeTitle}
      header={
        <>
          {data.reported && (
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
          key={pages.join('|')}
          ref={pager}
          style={{ flex: 1 }}
          initialPage={pages.indexOf(current)}
          onPageSelected={(event) => select(event.nativeEvent.position)}
        >
          {pages.map((questionId, page) => (
            <View key={questionId} style={{ flex: 1 }}>
              <QueuePage
                topicId={topicId}
                questionId={questionId}
                near={Math.abs(page - pages.indexOf(current)) <= NEIGHBOURS}
                version={questionId === current ? version : 'current'}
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
              {data.reasons.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[1] }}>
                  {data.reasons.map(({ reason, count }) => (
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
                  loading={close.pending}
                  onPress={() =>
                    showDialog({
                      title: open.length > 1 ? t('workshop.closeTitleMany', { count: open.length }) : t('workshop.closeTitleOne'),
                      message: t('workshop.closeText'),
                      icon: CheckCircleIcon,
                      actions: [
                        { label: t('workshop.closeConfirm'), onPress: dismiss },
                        { label: t('topic.cancel'), variant: 'plain' },
                      ],
                    })
                  }
                >
                  {t('workshop.close')}
                </Button>
                <Button style={{ flex: 1 }} full icon={PencilSimpleIcon} disabled={close.pending} onPress={() => openQuestionEditor(topicId, current, true)}>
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
