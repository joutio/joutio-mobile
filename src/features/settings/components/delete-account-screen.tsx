import { router } from '@/shared/navigation/router'
import { zodResolver } from '@hookform/resolvers/zod'
import { OTP_LENGTH, otpSchema, useDeleteAccount, useRequestDeletionCode, useSettingsScreen } from '@joutio/client/account'
import { useProfileScreen, useTitlesScreen } from '@joutio/client/player'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { View } from 'react-native'
import { Notice, Button, CheckCircleIcon, CodeInput, EmptyState, MobileTopBar, Screen, Text, tokens, WarningIcon } from '@/design-system'
import { useLogout } from '@/features/auth'
import { formatNumber, tierLabel } from '@/features/topic/lib/format'
import { tierOf } from '@/shared/utils/tier'
import { useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'

/**
 * Supprimer mon compte (`reglages.md` § 3) : ce que le joueur perd, puis le code reçu par e-mail. La suppression est
 * immédiate et définitive ; la confirmation ramène à la connexion. Le bilan vient du Profil et des Titres, l'adresse
 * des Réglages.
 */
export function DeleteAccountScreen() {
  const t = useT()
  const email = useSettingsScreen().data?.email
  const profile = useProfileScreen().data
  const titles = useTitlesScreen({}).data?.pages[0]?.titles.totalElements ?? 0
  const request = useRequestDeletionCode()
  const remove = useDeleteAccount()
  const logout = useLogout()
  const form = useForm({ resolver: zodResolver(otpSchema), mode: 'onChange', defaultValues: { code: '' } })

  useEffect(() => {
    request.mutate()
    // Un seul code à l'ouverture ; « Renvoyer le code » en redemande un.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const rating = profile?.rating ?? null
  const rank = rating !== null ? t('deletion.rank', { tier: tierLabel(tierOf(rating)), rating: formatNumber(rating) }) : ''
  const summary = t('deletion.summary', { rank, badges: profile?.badges.earnedCount ?? 0, titles })

  if (remove.isSuccess) {
    return (
      <Screen contentStyle={{ flexGrow: 1, justifyContent: 'center', padding: tokens.space[5] }}>
        <EmptyState
          icon={CheckCircleIcon}
          title={t('deletion.done')}
          description={t('deletion.doneText')}
          action={
            <Button style={{ alignSelf: 'center' }} loading={logout.isPending} onPress={() => logout.mutate()}>
              {t('deletion.finish')}
            </Button>
          }
        />
      </Screen>
    )
  }

  return (
    <Screen
      header={<MobileTopBar variant="inline" back={t('profile.settings')} onBack={() => router.back()} title={t('deletion.title')} />}
      contentStyle={{ flexGrow: 1, gap: tokens.space[6], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[4], paddingBottom: tokens.space[5] }}
      scrollProps={{ keyboardShouldPersistTaps: 'handled' }}
    >
      <Notice tone="error" title={t('deletion.warning')} message={summary} icon={WarningIcon} />
      <View style={{ gap: tokens.space[4] }}>
        <Text variant="callout" color="muted">
          {t('deletion.games')}
        </Text>
        <Text variant="callout" color="muted">
          {t('mobile.settings.deletePremium')}
        </Text>
      </View>
      <View style={{ gap: tokens.space[3] }}>
        <Text variant="callout" weight="600">
          {request.isError ? errorText(request.error) : t('deletion.codeSent', { email: email ?? t('settings.yourAddress') })}
        </Text>
        <Controller
          control={form.control}
          name="code"
          render={({ field }) => (
            <CodeInput autoFocus value={field.value} length={OTP_LENGTH} error={remove.isError} label={t('deletion.codeLabel')} onChange={field.onChange} />
          )}
        />
        {remove.isError && (
          <Text variant="caption" color="wrong">
            {errorText(remove.error)}
          </Text>
        )}
        <Button variant="plain" size="S" style={{ alignSelf: 'flex-start' }} loading={request.isPending} onPress={() => request.mutate()}>
          {t('onboarding.code.resend')}
        </Button>
      </View>
      <View style={{ marginTop: 'auto', gap: tokens.space[3] }}>
        <Button
          full
          variant="filled"
          tone="destructive"
          disabled={!form.formState.isValid}
          loading={remove.isPending}
          onPress={() => void form.handleSubmit(({ code }) => remove.mutate({ body: { code } }))()}
        >
          {t('deletion.confirm')}
        </Button>
        <Button full variant="plain" tone="neutral" onPress={() => router.back()}>
          {t('deletion.keep')}
        </Button>
      </View>
    </Screen>
  )
}
