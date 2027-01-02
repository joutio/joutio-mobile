import { zodResolver } from '@hookform/resolvers/zod'
import {
  CONTENT_NOTICE_CATEGORIES,
  type ContentNoticeCategory,
  contentNoticeSchema,
  guestContentNoticeSchema,
  MAX_NOTICE_DESCRIPTION,
  MAX_NOTICE_NAME,
  useSessionScreen,
  useSettingsScreen,
  useSubmitContentNotice,
} from '@joutio/client/account'
import { buildShareUrl } from '@joutio/client/core/share'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button, Field, FormScreen, ListGroup, ListRow, Text } from '@/design-system'
import { useIsGuest } from '@/features/auth'
import { formError, useT, type MessageKey } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { toastError } from '@/lib/errors'

/**
 * Signaler un sujet depuis sa fiche (2026-11-15) : notification de contenu illicite (LCEN/DSA), traitée par la
 * modération. Lien du sujet, pseudonyme et e-mail du joueur sont remplis d'office ; un invité donne son nom et son adresse.
 */
export function ReportTopicScreen() {
  return useIsGuest() ? <ReportTopic guest /> : <MemberReportTopic />
}

/** Un joueur inscrit : ce qu'il signe vient de son compte. */
function MemberReportTopic() {
  const pseudonym = useSessionScreen().data?.player?.pseudonym
  const email = useSettingsScreen().data?.email
  return <ReportTopic sender={pseudonym && email ? { name: pseudonym, email } : undefined} />
}

const memberNoticeSchema = contentNoticeSchema.extend({ name: z.string(), email: z.string() })

function ReportTopic({ guest = false, sender }: { guest?: boolean; sender?: { name: string; email: string } }) {
  const t = useT()
  const { topicId, name = '' } = useLocalSearchParams<{ topicId: string; name?: string }>()
  const onClose = () => router.back()
  const form = useForm({
    resolver: zodResolver(guest ? guestContentNoticeSchema : memberNoticeSchema),
    mode: 'onChange',
    defaultValues: { name: '', email: '', description: '', goodFaith: false },
  })
  const [sent, setSent] = useState(false)
  const notice = useSubmitContentNotice()
  const report = {
    isPending: notice.isPending,
    mutate: ({
      category,
      description,
      goodFaith,
      ...given
    }: {
      name: string
      email: string
      category: ContentNoticeCategory
      description: string
      goodFaith: boolean
    }) =>
      notice.mutate(
        {
          body: {
            ...(sender ?? given),
            quality: category === 'COPYRIGHT' || category === 'IMAGE_RIGHTS' ? 'RIGHTS_HOLDER' : 'THIRD_PARTY',
            contentUrl: buildShareUrl({ kind: 'topic', id: topicId }),
            category,
            description,
            goodFaith,
            rightsEvidence: null,
            website: null,
          },
        },
        { onSuccess: () => setSent(true), onError: (error) => toastError(error, t('report.error')) },
      ),
  }
  const ready = form.formState.isValid && (guest || sender !== undefined)
  return (
    <FormScreen
      title={sent ? t('report.sent') : t('topicReport.title')}
      subtitle={sent ? undefined : name}
      back={t('pending.topic')}
      onBack={onClose}
      footer={
        sent ? (
          <Button full variant="gray" tone="neutral" onPress={onClose}>
            {t('play.close')}
          </Button>
        ) : (
          <Button full size="L" disabled={!ready} loading={report.isPending} onPress={() => void form.handleSubmit((values) => report.mutate(values))()}>
            {t('report.send')}
          </Button>
        )
      }
    >
      {sent ? (
        <Text variant="callout" color="muted" align="center">
          {t('topicReport.thanks')}
        </Text>
      ) : (
        <>
          <Controller
            control={form.control}
            name="category"
            render={({ field }) => (
              <ListGroup surface="surface">
                {CONTENT_NOTICE_CATEGORIES.map((item, index) => (
                  <ListRow
                    key={item}
                    label={t(`topicReport.reason.${item}` as MessageKey)}
                    sub={t(`topicReport.reason.${item}.sub` as MessageKey)}
                    control="radio"
                    on={field.value === item}
                    onToggle={() => field.onChange(item)}
                    last={index === CONTENT_NOTICE_CATEGORIES.length - 1}
                  />
                ))}
              </ListGroup>
            )}
          />
          <Controller
            control={form.control}
            name="description"
            render={({ field }) => (
              <Field
                label={t('topicReport.description')}
                placeholder={t('topicReport.placeholder')}
                multiline
                value={field.value}
                maxLength={MAX_NOTICE_DESCRIPTION}
                onChangeText={field.onChange}
              />
            )}
          />
          {guest && (
            <>
              <Controller
                control={form.control}
                name="name"
                render={({ field }) => (
                  <Field
                    label={t('topicReport.name')}
                    autoComplete="name"
                    textContentType="name"
                    value={field.value}
                    maxLength={MAX_NOTICE_NAME}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                  />
                )}
              />
              <Controller
                control={form.control}
                name="email"
                render={({ field, fieldState }) => (
                  <Field
                    label={t('topicReport.email')}
                    hint={t('topicReport.emailHint')}
                    placeholder={t('onboarding.login.emailPlaceholder')}
                    keyboardType="email-address"
                    inputMode="email"
                    autoComplete="email"
                    textContentType="emailAddress"
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={fieldState.isTouched && fieldState.error?.message ? formError(fieldState.error.message) : undefined}
                  />
                )}
              />
            </>
          )}
          <Controller
            control={form.control}
            name="goodFaith"
            render={({ field }) => (
              <ListGroup surface="surface">
                <ListRow label={t('topicReport.goodFaith')} control="check" on={field.value} onToggle={field.onChange} last />
              </ListGroup>
            )}
          />
        </>
      )}
    </FormScreen>
  )
}
