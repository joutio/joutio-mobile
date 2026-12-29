import PagerView, { type PagerViewRef } from '@expo/ui/community/pager-view'
import { router } from '@/shared/navigation/router'
import { memo, useMemo, useRef, useState, type ReactNode } from 'react'
import { View } from 'react-native'
import {
  ArchiveIcon,
  ArrowCounterClockwiseIcon,
  Button,
  CheckCircleIcon,
  ClockCounterClockwiseIcon,
  DotsThreeVerticalIcon,
  EmptyState,
  HourglassMediumIcon,
  IconButton,
  Menu,
  PencilSimpleIcon,
  PersistentSheet,
  Pill,
  PlayerRow,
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
  XCircleIcon,
  type AnswerCardProps,
  type Detent,
  type Icon,
  type MenuItem,
  type PillProps,
} from '@/design-system'
import { QUESTION_CHOICES, type QuestionChoice } from '@joutio/client/game'
import {
  useArchiveQuestion,
  useCloseQuestionReports,
  useReinstateQuestion,
  useSuspendQuestion,
  type QuestionAction,
  type QuestionDossier,
  type QuestionStatus,
  type ReportItem,
  type WorkshopQuestionView,
} from '@joutio/client/workshop'
import type { MessageKey } from '@joutio/client/core/i18n'
import { useWorkshopCommand } from '../hooks/use-authoring'
import { openQuestionEditor } from './questions-screen'
import { LANGUAGE_NAME, REASON_LABEL, STATUS_LABEL, currentLanguage, formatDate, t, useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'
import { playerAvatar } from '@/shared/utils/avatar'

type Version = 'current' | 'reported'

/** Pages lues de part et d'autre de la question affichée ; les autres attendent leur tour (squelette). */
const NEIGHBOURS = 1

/** « 28 oct. » dans la langue courante. */
const shortDate = (value: string) => formatDate(new Date(value), currentLanguage(), { day: 'numeric', month: 'short' })

/** Réponses dans l'ordre A–D, la bonne marquée, sans interaction (`QuestionBlock` du duel). */
function cardsOf(question: WorkshopQuestionView, correct: QuestionChoice): (AnswerCardProps & { key: string })[] {
  return QUESTION_CHOICES.map((choice) => ({ key: choice, label: question.answers[choice] ?? '', state: choice === correct ? 'correct' : 'rest' }))
}

/** Historique en une ligne, à la place d'une liste de signalements clos (« Déjà signalée 2 fois · corrigée le 28 oct. »). */
function historyLine(history: QuestionDossier['history'], open: boolean): string | undefined {
  if (!history) return undefined
  const resolved = history.lastOutcome === 'RESOLVED'
  const outcome = t(resolved ? 'workshop.historyResolved' : 'workshop.historyDismissed', { date: shortDate(history.lastReviewedAt) })
  if (!open) return `${outcome.charAt(0).toUpperCase()}${outcome.slice(1)}`
  return t('workshop.historyCount', { count: history.closedCount, last: outcome })
}

/** Statut de la question, en pilule : en jeu, ou ce qui l'en retire. */
const STATUS_PILL: Record<QuestionStatus, { tone: PillProps['tone']; icon: Icon; label: MessageKey }> = {
  APPROVED: { tone: 'correct', icon: CheckCircleIcon, label: 'workshop.inPlay' },
  SUSPENDED: { tone: 'suspended', icon: ProhibitIcon, label: 'workshop.suspended' },
  ARCHIVED: { tone: 'neutral', icon: ArchiveIcon, label: STATUS_LABEL.ARCHIVED },
  PENDING: { tone: 'neutral', icon: HourglassMediumIcon, label: STATUS_LABEL.PENDING },
  REJECTED: { tone: 'wrong', icon: XCircleIcon, label: STATUS_LABEL.REJECTED },
}

/** La question telle que les joueurs la voient : actuelle, ou telle que signalée (`reported`). */
const QuestionPage = memo(function QuestionPage({ dossier, version, peek }: { dossier: QuestionDossier; version: Version; peek: number }) {
  const t = useT()
  const { colors } = useTheme()
  const shown = version === 'reported' && dossier.reported ? dossier.reported : dossier
  const status = STATUS_PILL[dossier.status]
  const cards = useMemo(() => cardsOf(shown.question, shown.correctAnswer), [shown.question, shown.correctAnswer])
  return (
    <View style={{ flex: 1, gap: tokens.space[3], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: peek + tokens.space[3] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: tokens.space[2] }}>
        <Text variant="headline">{t('workshop.question')}</Text>
        <Pill tone={status.tone} icon={status.icon}>
          {t(status.label)}
        </Pill>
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

function PageSkeleton() {
  return (
    <View style={{ gap: tokens.space[3], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2] }}>
      <Skeleton shape="card" />
      <Skeleton shape="row" />
      <Skeleton shape="row" />
    </View>
  )
}

function ReportCard({ report, highlighted, onOpenPlayer }: { report: ReportItem; highlighted: boolean; onOpenPlayer?: (playerId: string) => void }) {
  const t = useT()
  const { colors, radius } = useTheme()
  const { reporter, status } = report
  const written = `${LANGUAGE_NAME[report.language]} · ${shortDate(report.createdAt)}`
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
      {/* L'auteur, lu par le staff seul ; un compte supprimé n'a plus de fiche. */}
      {reporter && (
        <PlayerRow
          name={reporter.pseudonym}
          premium={reporter.premium}
          src={playerAvatar(reporter)}
          sub={written}
          chevron
          last
          style={{ marginHorizontal: -tokens.space[4], marginTop: -tokens.space[2] }}
          onPress={() => onOpenPlayer?.(reporter.playerId)}
        />
      )}
      {reporter === null && <Text color="muted">{t('moderation.reporterDeleted')}</Text>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[1] }}>
        {(status === 'RESOLVED' || status === 'DISMISSED') && <Pill tone="neutral">{t(status === 'RESOLVED' ? 'moderation.reportResolved' : 'moderation.reportDismissed')}</Pill>}
        {report.reasons.map((reason) => (
          <Pill key={reason} tone="wrong">
            {t(REASON_LABEL[reason])}
          </Pill>
        ))}
      </View>
      {report.comment ? <Text>{`« ${report.comment} »`}</Text> : <Text color="muted">{t('workshop.noComment')}</Text>}
      {!reporter && (
        <Text variant="caption" color="muted">
          {written}
        </Text>
      )}
    </View>
  )
}

/** Une page voisine de la file : sa question, ou un squelette le temps de sa lecture. */
export interface NeighbourProps {
  questionId: string
  children: (dossier: QuestionDossier | undefined) => ReactNode
}

export interface QuestionReportsViewProps {
  /** Écran précédent, par son nom. */
  back: string
  /** Nom du sujet déjà connu, le temps de la lecture. */
  name?: string
  /** La question affichée ; pendant la lecture d'une autre, la précédente reste. */
  current: string
  onSelect: (questionId: string) => void
  dossier: QuestionDossier | undefined
  query: { isError: boolean; error: unknown; refetch: () => unknown }
  /** Les questions à balayer ; `offset` et `total` quand elles sont une partie d'une liste plus longue. */
  queue: { questions: readonly string[]; offset?: number; total?: number }
  /** Lit une question voisine, quand elle est proche de la page affichée. */
  Neighbour: (props: NeighbourProps) => ReactNode
  /** Ce que dit l'écran une fois la file vidée. */
  doneText: string
  /** Signalement mis en avant (ouverture depuis une notification). */
  highlight?: string
  /** Sous les signalements, dans la feuille. */
  after?: ReactNode
  /** Le staff : ce qu'il peut faire de la question, au-delà de clore et modifier. Absent pour l'équipe du sujet. */
  staffActions?: readonly QuestionAction[]
  /** Ouvre la fiche de l'auteur d'un signalement (staff). */
  onOpenPlayer?: (playerId: string) => void
}

/**
 * Signalements d'une question, en file de tri (`creation.md`, Signalements d'une question ; `moderation.md` § 4 pour le
 * staff) : la question en plein écran, telle que les joueurs la voient (Actuelle / Signalée), et ses signalements dans une
 * `PersistentSheet` (feuille native à crans). On balaie entre les questions de la file ; après « Clore », la suivante
 * arrive. Écran de tâche, hors onglets ; le retour revient à l'écran d'origine.
 */
export function QuestionReportsView({ back, name, current, onSelect, dossier, query, queue, Neighbour, doneText, highlight, after, staffActions, onOpenPlayer }: QuestionReportsViewProps) {
  const t = useT()
  const { colors } = useTheme()
  const closeReports = useCloseQuestionReports()
  const suspendQuestion = useSuspendQuestion()
  const reinstateQuestion = useReinstateQuestion()
  const archiveQuestion = useArchiveQuestion()
  const close = useWorkshopCommand({ success: 'workshop.reportsClosed', error: 'workshop.reportsCloseError' })
  const suspend = useWorkshopCommand({ success: 'moderation.suspended', error: 'workshop.lifecycleError' })
  const reinstate = useWorkshopCommand({ success: 'moderation.reinstated', error: 'workshop.lifecycleError' })
  const archive = useWorkshopCommand({ success: 'moderation.archived', error: 'workshop.lifecycleError' })
  const pending = close.pending || suspend.pending || reinstate.pending || archive.pending
  const pager = useRef<PagerViewRef>(null)
  const [detent, setDetent] = useState<Detent>(highlight ? 'half' : 'peek')
  const [version, setVersion] = useState<Version>('current')
  const [peek, setPeek] = useState(200)
  // Toute la file a été traitée ici : plus rien à trier.
  const [allDone, setAllDone] = useState(false)

  const { questions, offset = 0, total = questions.length } = queue
  const index = questions.indexOf(current)
  const position = index >= 0 && total > 1 ? ` · ${t('common.countOf', { index: offset + index + 1, total })}` : ''

  const select = (next: string | undefined) => {
    if (!next || next === current) return
    onSelect(next)
    setVersion('current')
    setDetent('peek')
  }

  // Un pager et sa feuille : rien ne défile d'un bloc, le titre reste dans la barre.
  const bar = { title: t('workshop.reports'), subtitle: `${dossier?.topic.name ?? name ?? ''}${allDone ? '' : position}`, back, onBack: () => router.back(), compact: true }

  if (allDone)
    return (
      <Screen {...bar}>
        <EmptyState
          icon={CheckCircleIcon}
          title={t('workshop.allDone')}
          description={doneText}
          action={
            <Button style={{ alignSelf: 'center' }} onPress={() => router.back()}>
              {t('topic.back')}
            </Button>
          }
        />
      </Screen>
    )
  if (!dossier && query.isError)
    return (
      <Screen {...bar}>
        <EmptyState
          icon={WarningCircleIcon}
          title={t('workshop.reportsUnavailable')}
          description={errorText(query.error)}
          action={
            <Button style={{ alignSelf: 'center' }} onPress={() => void query.refetch()}>
              {t('callback.retry')}
            </Button>
          }
        />
      </Screen>
    )
  if (!dossier)
    return (
      <Screen {...bar} contentStyle={{ gap: tokens.space[3], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2] }}>
        <Skeleton shape="card" />
        <Skeleton shape="row" />
        <Skeleton shape="row" />
      </Screen>
    )

  const { open, reports } = dossier
  const history = historyLine(dossier.history, open > 0)
  // La question peut ne plus être dans la file (rien d'ouvert) : elle s'affiche seule.
  const pages = index >= 0 ? questions : [current]
  const currentPage = pages.indexOf(current)

  const closeOpen = (outcome: 'RESOLVED' | 'DISMISSED') => closeReports.mutateAsync({ path: { questionId: current }, body: { outcome, note: null } })
  /** Une question dont les signalements viennent d'être clos quitte la file : la suivante arrive. La promesse garde ouvert le dialog d'une action du menu. */
  const settle = (command: typeof close, work: () => Promise<unknown>) => {
    const next = index < 0 ? questions[0] : (questions[index + 1] ?? questions[index - 1])
    return command.confirm(work, open === 0 ? undefined : () => (next ? select(next) : setAllDone(true)))
  }
  const cancel = { label: t('topic.cancel'), variant: 'plain' } as const
  const confirmClose = () =>
    showDialog({
      title: open > 1 ? t('workshop.closeTitleMany', { count: open }) : t('workshop.closeTitleOne'),
      message: t('workshop.closeText'),
      icon: CheckCircleIcon,
      actions: [{ label: t('workshop.closeConfirm'), onPress: () => void settle(close, () => closeOpen('DISMISSED')) }, cancel],
    })
  /** Suspendre ne clôt rien : la question reste dans la file, et à l'écran. */
  const confirmSuspend = () =>
    showDialog({
      title: t('moderation.suspendTitle'),
      message: t(open > 0 ? 'moderation.suspendOpenText' : 'moderation.suspendText'),
      icon: ProhibitIcon,
      actions: [
        {
          label: t('moderation.suspend'),
          onPress: () => suspend.confirm(() => suspendQuestion.mutateAsync({ path: { questionId: current }, body: { note: null } })),
        },
        cancel,
      ],
    })
  const confirmReinstate = () =>
    showDialog({
      title: t('moderation.reinstateTitle'),
      message: t(open > 0 ? 'moderation.reinstateOpenText' : 'moderation.reinstateText'),
      icon: ArrowCounterClockwiseIcon,
      actions: [
        {
          label: t('moderation.reinstate'),
          onPress: () =>
            settle(reinstate, async () => {
              await reinstateQuestion.mutateAsync({ path: { questionId: current }, body: { note: null } })
              if (open > 0) await closeOpen('DISMISSED')
            }),
        },
        cancel,
      ],
    })
  const confirmArchive = () =>
    showDialog({
      title: t('workshop.archiveTitle'),
      message: t(open > 0 ? 'moderation.archiveOpenText' : 'moderation.archiveText'),
      icon: ArchiveIcon,
      actions: [
        {
          label: t('workshop.archive'),
          onPress: () =>
            settle(archive, async () => {
              await archiveQuestion.mutateAsync({ path: { questionId: current }, body: { note: null } })
              if (open > 0) await closeOpen('RESOLVED')
            }),
        },
        cancel,
      ],
    })
  const menu: MenuItem[] = [
    ...(staffActions?.includes('SUSPEND') ? [{ label: t('moderation.suspend'), icon: ProhibitIcon, onPress: confirmSuspend }] : []),
    ...(staffActions?.includes('REINSTATE') ? [{ label: t('moderation.reinstate'), icon: ArrowCounterClockwiseIcon, onPress: confirmReinstate }] : []),
    ...(staffActions?.includes('ARCHIVE') ? [{ label: t('workshop.archive'), icon: ArchiveIcon, onPress: confirmArchive }] : []),
  ]
  const edit = () => openQuestionEditor(dossier.topic.topicId, current, open > 0)

  return (
    <Screen
      scroll={false}
      {...bar}
      actions={
        menu.length > 0 ? (
          <Menu items={menu}>
            {(openMenu) => <IconButton icon={DotsThreeVerticalIcon} label={t('player.more')} variant="plain" tone="neutral" disabled={pending} onPress={openMenu} />}
          </Menu>
        ) : undefined
      }
      sticky={
        dossier.reported ? (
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
        ) : undefined
      }
      contentStyle={{ paddingBottom: 0 }}
    >
      <View style={{ flex: 1 }}>
        <PagerView
          // La file change (question traitée) : le pager repart sur la question courante.
          key={pages.join('|')}
          ref={pager}
          style={{ flex: 1 }}
          initialPage={currentPage}
          onPageSelected={(event) => select(pages[event.nativeEvent.position])}
        >
          {pages.map((questionId, page) => (
            <View key={questionId} style={{ flex: 1 }}>
              {questionId === current ? (
                <QuestionPage dossier={dossier} version={version} peek={peek} />
              ) : Math.abs(page - currentPage) <= NEIGHBOURS ? (
                <Neighbour questionId={questionId}>
                  {(neighbour) => (neighbour ? <QuestionPage dossier={neighbour} version="current" peek={peek} /> : <PageSkeleton />)}
                </Neighbour>
              ) : (
                <PageSkeleton />
              )}
            </View>
          ))}
        </PagerView>
        <PersistentSheet
          label={t('workshop.reportsOfQuestion')}
          detent={detent}
          onDetentChange={setDetent}
          onPeekHeight={setPeek}
          locked={reports.length === 0}
          header={
            <View style={{ gap: tokens.space[2] }}>
              <Text variant="headline">
                {open > 0 ? t(open > 1 ? 'workshop.openMany' : 'workshop.openOne', { count: open }) : t('workshop.reportsDone')}
              </Text>
              {history && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] }}>
                  <ClockCounterClockwiseIcon size={14} color={colors.muted} />
                  <Text variant="caption" color="muted">
                    {history}
                  </Text>
                </View>
              )}
              {dossier.reasons.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[1] }}>
                  {dossier.reasons.map(({ reason, count }) => (
                    <Pill key={reason} tone="wrong">
                      {t('common.labelCount', { label: t(REASON_LABEL[reason]), count })}
                    </Pill>
                  ))}
                </View>
              )}
            </View>
          }
          footer={
            open > 0 ? (
              <View style={{ flexDirection: 'row', gap: tokens.space[2] }}>
                <Button style={{ flex: 1 }} full variant="gray" tone="neutral" loading={close.pending} disabled={pending} onPress={confirmClose}>
                  {t('workshop.close')}
                </Button>
                <Button style={{ flex: 1 }} full icon={PencilSimpleIcon} disabled={pending} onPress={edit}>
                  {t('settings.bannerEdit')}
                </Button>
              </View>
            ) : staffActions?.includes('EDIT') ? (
              <Button full variant="gray" tone="neutral" icon={PencilSimpleIcon} disabled={pending} onPress={edit}>
                {t('settings.bannerEdit')}
              </Button>
            ) : undefined
          }
        >
          {reports.map((report) => (
            <ReportCard key={report.reportId} report={report} highlighted={report.reportId === highlight} onOpenPlayer={onOpenPlayer} />
          ))}
          {after}
        </PersistentSheet>
      </View>
    </Screen>
  )
}
