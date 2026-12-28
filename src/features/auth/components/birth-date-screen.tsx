import { zodResolver } from '@hookform/resolvers/zod'
import { birthDateSchema, BIRTH_DATE_PROBLEMS, isoDay } from '@joutio/client/account'
import { Controller, useForm } from 'react-hook-form'
import { View } from 'react-native'
import { Button, CakeIcon, Notice, ProhibitIcon, Screen, Text, tokens, useTheme } from '@/design-system'
import { BirthDatePicker } from '@/shared/components/birth-date-picker'
import { useT } from '@/lib/i18n'
import { useCompleteBirthDate } from '../hooks/use-login'
import { useSignInExpiry } from '../hooks/use-sign-in-expiry'
import { toastError } from '@/lib/errors'

/**
 * Date de naissance (`onboarding.md`) : action de connexion qu'identity demande aux comptes récents (`BIRTH_DATE`),
 * avant tout jeton. Une date sous 15 ans affiche la carte « réservé aux 15 ans et plus » sous le champ et garde
 * « Continuer » désactivé.
 */
export function BirthDateScreen({ signInId }: { signInId: string }) {
  const t = useT()
  const { colors } = useTheme()
  const save = useCompleteBirthDate(signInId)
  const expired = useSignInExpiry()
  const form = useForm({ resolver: zodResolver(birthDateSchema(isoDay(new Date()))), mode: 'onChange', defaultValues: { birthDate: '' } })
  // Moins de 15 ans, saisi ou refusé par identity : même carte.
  const tooYoung = form.formState.errors.birthDate?.message === 'tooYoung.title'
  const submit = form.handleSubmit(({ birthDate }) =>
    save.mutate(birthDate, {
      onError: (error) => {
        if (expired(error)) return
        if (error.type === BIRTH_DATE_PROBLEMS.underage) form.setError('birthDate', { message: 'tooYoung.title' })
        else toastError(error, t('birth.error'))
      },
    }),
  )

  return (
    <Screen
      contentStyle={{ gap: tokens.space[6], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[7], paddingBottom: tokens.space[5] }}
      scrollProps={{ keyboardShouldPersistTaps: 'handled' }}
      bottomBar={
        <View style={{ paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3] }}>
          <Button full disabled={!form.formState.isValid} loading={save.isPending || Boolean(save.data)} onPress={() => void submit()}>
            {t('common.continue')}
          </Button>
        </View>
      }
    >
      <View style={{ gap: tokens.space[3] }}>
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: tokens.radius.lg,
            backgroundColor: colors.accent,
            alignItems: 'center',
            justifyContent: 'center',
            transform: [{ rotate: '-6deg' }],
          }}
        >
          <CakeIcon size={28} weight="fill" color={colors.onAccent} />
        </View>
        <Text variant="title1" accessibilityRole="header">
          {t('birth.title')}
        </Text>
        <Text color="muted">{t('birth.text')}</Text>
      </View>
      <Controller
        control={form.control}
        name="birthDate"
        render={({ field }) => <BirthDatePicker value={field.value || null} onChange={(value) => field.onChange(value ?? '')} />}
      />
      {tooYoung && <Notice tone="error" icon={ProhibitIcon} title={t('tooYoung.title')} message={t('tooYoung.message')} />}
    </Screen>
  )
}
