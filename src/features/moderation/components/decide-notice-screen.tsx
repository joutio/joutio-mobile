import { zodResolver } from '@hookform/resolvers/zod'
import {
  decideContentNoticeSchema,
  MAX_NOTICE_REASON,
  NOTICE_DECISIONS,
  noticeAddress,
  useContentNoticeScreen,
  useDecideContentNotice,
  type ContentNoticeScreen,
  type DecideContentNoticeInput,
  type DecideContentNoticeValues,
} from '@joutio/client/moderation'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { View } from 'react-native'
import { Button, EmptyState, Field, FormScreen, ListGroup, ListRow, RadioGroup, Screen, SectionHeader, Skeleton, Text, toast, tokens, WarningCircleIcon } from '@/design-system'
import { errorText } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { useDecision } from '../hooks/use-decision'

const back = () => router.back()

/** Le signalement tel qu'il était à l'ouverture : la décision prise le fait relire avant que l'écran ne parte. */
function NoticeDecisionForm({ opened, topicId }: { opened: ContentNoticeScreen; topicId?: string }) {
  const t = useT()
  const [notice] = useState(opened)
  const { noticeId } = notice
  const allowed = notice.actions.includes('DECIDE')
  const decideNotice = useDecideContentNotice(noticeId)
  const { pending, decide } = useDecision('moderation.decideError')
  const { control, formState, handleSubmit } = useForm<DecideContentNoticeInput, unknown, DecideContentNoticeValues>({
    resolver: zodResolver(decideContentNoticeSchema),
    mode: 'onChange',
    defaultValues: { reason: '' },
  })
  useEffect(() => {
    if (!allowed) router.dismissTo({ pathname: '/moderation/notices/[id]', params: { id: noticeId, ...(topicId && { topicId }) } })
  }, [allowed, noticeId, topicId])
  if (!allowed) return null
  const submit = handleSubmit((values) =>
    decide(
      () => decideNotice(values),
      () => {
        toast.success(t('moderation.decideDone'))
        back()
      },
    ),
  )
  return (
    <FormScreen
      title={t('moderation.decide')}
      subtitle={notice.topic?.name ?? noticeAddress(notice.contentUrl)}
      back={t('moderation.notice')}
      onBack={back}
      footer={
        <Button full size="L" disabled={!formState.isValid} loading={pending} onPress={() => void submit()}>
          {t('moderation.decideSubmit')}
        </Button>
      }
    >
      <Text variant="callout" color="muted">
        {t('moderation.decideText')}
      </Text>
      <View style={{ gap: tokens.space[4] }}>
        <SectionHeader title={t('moderation.noticeOutcome')} />
        <Controller
          control={control}
          name="decision"
          render={({ field }) => (
            <RadioGroup label={t('moderation.noticeOutcome')}>
              <ListGroup surface="surface">
                {NOTICE_DECISIONS.map(({ value, label, hint }, index) => (
                  <ListRow
                    key={value}
                    label={t(label)}
                    sub={t(hint)}
                    control="radio"
                    on={field.value === value}
                    onToggle={() => field.onChange(value)}
                    last={index === NOTICE_DECISIONS.length - 1}
                  />
                ))}
              </ListGroup>
            </RadioGroup>
          )}
        />
      </View>
      <Controller
        control={control}
        name="reason"
        render={({ field }) => (
          <Field
            label={t('moderation.reason')}
            placeholder={t('moderation.decidePlaceholder')}
            multiline
            value={field.value}
            maxLength={MAX_NOTICE_REASON}
            counter={t('mobile.authoring.counter', { count: field.value.length, max: MAX_NOTICE_REASON })}
            onChangeText={field.onChange}
          />
        )}
      />
    </FormScreen>
  )
}

/** Décider d'un contenu signalé (`moderation.md` § 6) : la suite donnée et son motif, obligatoires, sans défaut. */
export function DecideNoticeScreen() {
  const t = useT()
  const { id, topicId } = useLocalSearchParams<{ id: string; topicId?: string }>()
  const { data, isError, error, isRefetching, refetch } = useContentNoticeScreen(id)
  if (data) return <NoticeDecisionForm opened={data} topicId={topicId} />
  return (
    <Screen
      title={t('moderation.decide')}
      back={t('moderation.notice')}
      onBack={back}
      contentStyle={{ flexGrow: 1, paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[7] }}
    >
      {isError ? (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('moderation.noticeError')}
          description={errorText(error)}
          action={
            <Button style={{ alignSelf: 'center' }} loading={isRefetching} onPress={() => void refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : (
        <View accessible accessibilityLabel={t('common.loading')}>
          <Skeleton shape="card" />
        </View>
      )}
    </Screen>
  )
}
