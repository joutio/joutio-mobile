import { zodResolver } from '@hookform/resolvers/zod'
import {
  closePlayerReportsSchema,
  MAX_STAFF_NOTE,
  reinstatementText,
  reinstatePlayerSchema,
  REPORT_OUTCOMES,
  staffPlayerName,
  SUSPENSION_DURATIONS,
  suspendPlayerSchema,
  suspensionReasonLabel,
  useClosePlayerReports,
  useReinstatePlayer,
  useStaffPlayerScreen,
  useSuspendPlayer,
  type ClosePlayerReportsInput,
  type ClosePlayerReportsValues,
  type StaffPlayerAction,
  type StaffPlayerScreen,
  type SuspendPlayerInput,
  type SuspendPlayerValues,
} from '@joutio/client/moderation'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useState, type ReactNode } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { View } from 'react-native'
import {
  Button,
  Chip,
  EmptyState,
  Field,
  FormScreen,
  ListGroup,
  ListRow,
  RadioGroup,
  Screen,
  SectionHeader,
  Skeleton,
  Text,
  toast,
  tokens,
  WarningCircleIcon,
} from '@/design-system'
import { errorText } from '@/lib/errors'
import { useLanguage, useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { useDecision } from '../hooks/use-decision'
import { SuspensionReasonSheet } from './suspension-reason-sheet'

const back = () => router.back()

type DecisionProps = { file: StaffPlayerScreen; name: string }

/** Attend le dossier, puis monte la décision si le serveur la permet encore ; sinon, retour au dossier. */
function PlayerDecision({ title, action, children }: { title: string; action: StaffPlayerAction; children: (props: DecisionProps) => ReactNode }) {
  const t = useT()
  const { userId } = useLocalSearchParams<{ userId: string }>()
  const { data, isError, error, isRefetching, refetch } = useStaffPlayerScreen(userId)
  if (data) return <Opened file={data} action={action} render={children} />
  return (
    <Screen
      title={title}
      back={t('moderation.file')}
      onBack={back}
      contentStyle={{ flexGrow: 1, gap: tokens.space[6], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[7] }}
    >
      {isError ? (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('moderation.fileError')}
          description={errorText(error)}
          action={
            <Button style={{ alignSelf: 'center' }} loading={isRefetching} onPress={() => void refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : (
        <View accessible accessibilityLabel={t('common.loading')} style={{ gap: tokens.space[6] }}>
          <Skeleton shape="row" />
          <Skeleton shape="card" />
        </View>
      )}
    </Screen>
  )
}

/** Le dossier tel qu'il était à l'ouverture : la décision prise le fait relire avant que l'écran ne parte. */
function Opened({ file, action, render }: { file: StaffPlayerScreen; action: StaffPlayerAction; render: (props: DecisionProps) => ReactNode }) {
  const t = useT()
  const [opened] = useState(file)
  const allowed = opened.actions.includes(action)
  const { userId } = opened.account
  useEffect(() => {
    if (!allowed) router.dismissTo({ pathname: '/moderation/players/[userId]', params: { userId } })
  }, [allowed, userId])
  if (!allowed) return null
  return render({ file: opened, name: staffPlayerName(opened.account.status, opened.profile?.player.pseudonym, t) })
}

function NoteField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const t = useT()
  return (
    <Field
      label={t('moderation.staffNote')}
      placeholder={t('moderation.staffNotePlaceholder')}
      multiline
      value={value}
      maxLength={MAX_STAFF_NOTE}
      counter={t('mobile.authoring.counter', { count: value.length, max: MAX_STAFF_NOTE })}
      onChangeText={onChange}
    />
  )
}

/** Suspendre un joueur (`moderation.md` § 5) : motif et durée obligatoires, sans défaut. */
export function SuspendPlayerScreen() {
  const t = useT()
  return (
    <PlayerDecision title={t('moderation.suspend')} action="SUSPEND">
      {(props) => <Suspension {...props} />}
    </PlayerDecision>
  )
}

function Suspension({ file, name }: DecisionProps) {
  const t = useT()
  const { account, openReports } = file
  const suspendPlayer = useSuspendPlayer(account.userId)
  const { pending, decide } = useDecision('moderation.playerSuspendError')
  const [choosing, setChoosing] = useState(false)
  const { control, formState, handleSubmit } = useForm<SuspendPlayerInput, unknown, SuspendPlayerValues>({
    resolver: zodResolver(suspendPlayerSchema),
    mode: 'onChange',
    defaultValues: { note: '', closeReports: openReports > 0 },
  })
  const submit = handleSubmit((values) =>
    decide(
      () => suspendPlayer(values),
      ({ reportsLeft }) => {
        toast.success(t('moderation.playerSuspendDone'))
        if (reportsLeft) toast.error(t('moderation.playerSuspendReportsLeft'))
        back()
      },
    ),
  )
  return (
    <Controller
      control={control}
      name="reason"
      render={({ field: reason }) => (
        <FormScreen
          title={t('moderation.suspend')}
          subtitle={name}
          back={t('moderation.file')}
          onBack={back}
          footer={
            <Button full size="L" variant="tinted" tone="destructive" disabled={!formState.isValid} loading={pending} onPress={() => void submit()}>
              {t('moderation.suspendPlayer')}
            </Button>
          }
          overlay={
            <SuspensionReasonSheet
              open={choosing}
              onClose={() => setChoosing(false)}
              value={reason.value}
              onChange={(value) => {
                reason.onChange(value)
                setChoosing(false)
              }}
            />
          }
        >
          <Text variant="callout" color="muted">
            {t('moderation.suspendPlayerText')}
          </Text>
          <ListGroup surface="surface">
            <ListRow
              label={t('moderation.reason')}
              value={reason.value ? suspensionReasonLabel(reason.value, t) : t('moderation.choose')}
              control="chevron"
              onPress={() => setChoosing(true)}
              last
            />
          </ListGroup>
          <View style={{ gap: tokens.space[4] }}>
            <SectionHeader title={t('moderation.duration')} />
            <Controller
              control={control}
              name="duration"
              render={({ field }) => (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[3] }}>
                  {SUSPENSION_DURATIONS.map(({ value, label }) => (
                    <Chip key={value} selected={field.value === value} onPress={() => field.onChange(value)}>
                      {t(label)}
                    </Chip>
                  ))}
                </View>
              )}
            />
          </View>
          <Controller control={control} name="note" render={({ field }) => <NoteField value={field.value} onChange={field.onChange} />} />
          {openReports > 0 && (
            <Controller
              control={control}
              name="closeReports"
              render={({ field }) => (
                <ListGroup surface="surface">
                  <ListRow
                    label={t(openReports > 1 ? 'moderation.suspendCloseMany' : 'moderation.suspendCloseOne', { count: openReports })}
                    sub={t('moderation.suspendCloseText')}
                    control="toggle"
                    on={field.value}
                    onToggle={field.onChange}
                    last
                  />
                </ListGroup>
              )}
            />
          )}
        </FormScreen>
      )}
    />
  )
}

/** Lever une suspension avant son terme. */
export function ReinstatePlayerScreen() {
  const t = useT()
  return (
    <PlayerDecision title={t('moderation.reactivate')} action="REINSTATE">
      {(props) => <Reinstatement {...props} />}
    </PlayerDecision>
  )
}

function Reinstatement({ file, name }: DecisionProps) {
  const t = useT()
  const language = useLanguage()
  const reinstatePlayer = useReinstatePlayer(file.account.userId)
  const { pending, decide } = useDecision('moderation.reactivateError')
  const { control, formState, handleSubmit } = useForm({ resolver: zodResolver(reinstatePlayerSchema), mode: 'onChange', defaultValues: { note: '' } })
  const submit = handleSubmit((values) =>
    decide(
      () => reinstatePlayer(values),
      () => {
        toast.success(t('moderation.reactivateDone'))
        back()
      },
    ),
  )
  return (
    <FormScreen
      title={t('moderation.reactivate')}
      subtitle={name}
      back={t('moderation.file')}
      onBack={back}
      footer={
        <Button full size="L" disabled={!formState.isValid} loading={pending} onPress={() => void submit()}>
          {t('moderation.reactivatePlayer')}
        </Button>
      }
    >
      {file.currentSuspension && (
        <Text variant="callout" color="muted">
          {reinstatementText(file.currentSuspension, t, language)}
        </Text>
      )}
      <Controller control={control} name="note" render={({ field }) => <NoteField value={field.value} onChange={field.onChange} />} />
    </FormScreen>
  )
}

/** Clore un signalement (`threadId` et `reportId` en paramètres), ou tous ceux qui attendent, avec la même décision. */
export function CloseReportsScreen() {
  const t = useT()
  return (
    <PlayerDecision title={t('moderation.close')} action="CLOSE_REPORTS">
      {(props) => <ReportsClosure {...props} />}
    </PlayerDecision>
  )
}

function ReportsClosure({ file, name }: DecisionProps) {
  const t = useT()
  const { threadId, reportId, from } = useLocalSearchParams<{ userId: string; threadId?: string; reportId?: string; from?: 'reports' }>()
  const one = threadId && reportId ? { threadId, reportId } : undefined
  const count = one ? 1 : file.openReports
  const closeReports = useClosePlayerReports(file.account.userId, one)
  const { pending, decide } = useDecision('moderation.closeReportsError')
  const { control, formState, handleSubmit } = useForm<ClosePlayerReportsInput, unknown, ClosePlayerReportsValues>({
    resolver: zodResolver(closePlayerReportsSchema),
    mode: 'onChange',
    defaultValues: { note: '' },
  })
  const submit = handleSubmit((values) =>
    decide(
      () => closeReports(values),
      () => {
        toast.success(t(count > 1 ? 'moderation.closeReportsDone' : 'moderation.closeReportDone', { count }))
        back()
      },
    ),
  )
  return (
    <FormScreen
      title={t('moderation.close')}
      subtitle={name}
      back={t(from === 'reports' ? 'workshop.reports' : 'moderation.file')}
      onBack={back}
      footer={
        <Button full size="L" disabled={!formState.isValid} loading={pending} onPress={() => void submit()}>
          {t(count > 1 ? 'moderation.closeReports' : 'moderation.closeReport', { count })}
        </Button>
      }
    >
      <Text variant="callout" color="muted">
        {t(count > 1 ? 'moderation.closeReportsText' : 'moderation.closeReportText')}
      </Text>
      <Controller
        control={control}
        name="outcome"
        render={({ field }) => (
          <RadioGroup label={t('moderation.decision')}>
            <ListGroup surface="surface">
              {REPORT_OUTCOMES.map(({ value, label, hint }, index) => (
                <ListRow
                  key={value}
                  label={t(label)}
                  sub={t(hint)}
                  control="radio"
                  on={field.value === value}
                  onToggle={() => field.onChange(value)}
                  last={index === REPORT_OUTCOMES.length - 1}
                />
              ))}
            </ListGroup>
          </RadioGroup>
        )}
      />
      <Controller control={control} name="note" render={({ field }) => <NoteField value={field.value} onChange={field.onChange} />} />
    </FormScreen>
  )
}
