import { zodResolver } from '@hookform/resolvers/zod'
import { birthDateSchema, isoDay, useSettingsScreen, useUpdateBirthDate } from '@joutio/client/account'
import { Controller, useForm, useFormState } from 'react-hook-form'
import { Button, FormScreen, toast } from '@/design-system'
import { useT } from '@/lib/i18n'
import { BirthDatePicker } from '@/shared/components/birth-date-picker'
import { router } from '@/shared/navigation/router'
import { toastError } from '@/lib/errors'

const back = () => router.back()

/** Date de naissance, modifiable ici seulement (`editer-profil.md` § 5), sur son écran : enregistrée à la validation. */
export function BirthDateScreen() {
  const data = useSettingsScreen().data
  // Le brouillon part de la valeur enregistrée : le formulaire attend la lecture.
  return data ? <BirthDateForm value={data.birthDate} /> : null
}

function BirthDateForm({ value }: { value: string | null | undefined }) {
  const t = useT()
  const save = useUpdateBirthDate()
  const form = useForm({ resolver: zodResolver(birthDateSchema(isoDay(new Date()))), mode: 'onChange', defaultValues: { birthDate: value ?? '' } })
  const { isValid } = useFormState({ control: form.control })
  const submit = form.handleSubmit(({ birthDate }) =>
    save.mutate(
      { body: { birthDate } },
      {
        onSuccess: () => {
          toast.success(t('account.birthDateSaved'))
          router.back()
        },
        onError: (error) => toastError(error, t('birth.error')),
      },
    ),
  )
  return (
    <FormScreen
      title={t('account.birthDate')}
      back={t('settings.account')}
      onBack={back}
      footer={
        <Button full size="L" disabled={!form.formState.isDirty || !isValid} loading={save.isPending || save.isSuccess} onPress={() => void submit()}>
          {t('account.validate')}
        </Button>
      }
    >
      <Controller
        control={form.control}
        name="birthDate"
        render={({ field }) => <BirthDatePicker value={field.value || null} onChange={(next) => field.onChange(next ?? '')} />}
      />
    </FormScreen>
  )
}
