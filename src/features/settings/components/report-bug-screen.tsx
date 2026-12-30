import { zodResolver } from '@hookform/resolvers/zod'
import { bugReportSchema, MAX_BUG_DESCRIPTION, useReportBug } from '@joutio/client/account'
import { useForm, useWatch } from 'react-hook-form'
import { Platform, View } from 'react-native'
import { Button, Field, FormScreen, ImagePicker, SectionHeader, Text, tokens } from '@/design-system'
import { useImageUpload } from '@/features/media/use-image-upload'
import { toastError } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { appVersion, clientVersion, deviceName } from '@/shared/utils/app-info'

/** Signaler un bug (`reglages.md` § 6) : ce qui ne va pas et, facultative, une capture. Les versions et l'appareil sont joints. */
export function ReportBugScreen() {
  const t = useT()
  const onClose = () => router.back()
  const form = useForm({ resolver: zodResolver(bugReportSchema), mode: 'onChange', defaultValues: { description: '', screenshotUrl: '' } })
  const [description, screenshotUrl] = useWatch({ control: form.control, name: ['description', 'screenshotUrl'] })
  // Une capture s'envoie entière : sans recadrage, sa forme ne compte pas.
  const screenshot = useImageUpload((url) => form.setValue('screenshotUrl', url), [9, 16], { crop: false })
  const report = useReportBug()
  const sent = report.isSuccess
  const send = (values: { description: string; screenshotUrl: string }) =>
    report.mutate(
      {
        body: {
          description: values.description,
          screenshotUrl: values.screenshotUrl || null,
          platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
          appVersion,
          clientVersion,
          device: deviceName,
        },
      },
      { onError: (error) => toastError(error, t('report.error')) },
    )
  return (
    <FormScreen
      title={sent ? t('report.sent') : t('help.reportBug')}
      back={t('settings.help')}
      onBack={onClose}
      footer={
        sent ? (
          <Button full variant="gray" tone="neutral" onPress={onClose}>
            {t('report.close')}
          </Button>
        ) : (
          <Button full size="L" disabled={!form.formState.isValid || screenshot.uploading} loading={report.isPending} onPress={() => void form.handleSubmit(send)()}>
            {t('report.send')}
          </Button>
        )
      }
    >
      {sent ? (
        <Text variant="callout" color="muted" align="center">
          {t('bugReport.thanks')}
        </Text>
      ) : (
        <>
          <Field
            label={t('bugReport.what')}
            placeholder={t('bugReport.placeholder')}
            multiline
            value={description}
            maxLength={MAX_BUG_DESCRIPTION}
            counter={`${description.length} / ${MAX_BUG_DESCRIPTION}`}
            onChangeText={(text) => form.setValue('description', text, { shouldValidate: true })}
          />
          <View style={{ gap: tokens.space[4] }}>
            <SectionHeader title={t('bugReport.screenshot')} />
            <ImagePicker
              image={screenshotUrl || undefined}
              hint={screenshot.progressHint}
              progress={screenshot.progress}
              onPick={screenshot.pick}
              onRemove={() => form.setValue('screenshotUrl', '')}
            />
          </View>
          <Text variant="caption" color="muted">
            {t('bugReport.attached')}
          </Text>
        </>
      )}
    </FormScreen>
  )
}
