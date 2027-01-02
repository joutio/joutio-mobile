import { zodResolver } from '@hookform/resolvers/zod'
import { router } from '@/shared/navigation/router'
import { Controller, useForm } from 'react-hook-form'
import { View } from 'react-native'
import { GUEST_REASONS, loginSchema, type GuestReason } from '@joutio/client/account'
import type { z } from 'zod'
import { Button, Field, HAIRLINE, Logo, Screen, SocialButton, Text, tokens, useTheme } from '@/design-system'
import { useLoginEmailStore } from '../login-email-store'
import { useLoginWithFacebook, useLoginWithGoogle, usePlayAsGuest, useRequestLoginCode } from '../hooks/use-login'
import { isFacebookSignInAvailable } from '../lib/facebook'
import { isGoogleSignInAvailable } from '../lib/google'
import { LegalNotice } from './legal-notice'
import { formError, useT } from '@/lib/i18n'
import { useResetOnReturn } from '@/shared/hooks/use-reset-on-return'
import { toastError } from '@/lib/errors'
import { signInErrorText } from '../lib/sign-in-error'

type LoginForm = z.infer<typeof loginSchema>

/**
 * La seule page où l'on se connecte et où l'on crée son compte : fournisseurs sociaux, puis e-mail et code, sans mot de passe. Une adresse
 * inconnue crée le compte, une adresse connue l'ouvre. À l'entrée, on peut aussi jouer sans compte ; `reason` : un invité y vient d'un
 * écran, et y retourne.
 */
export function LoginScreen({ reason }: { reason?: GuestReason }) {
  const t = useT()
  const { colors } = useTheme()
  const email = useLoginEmailStore((state) => state.email)
  const setEmail = useLoginEmailStore((state) => state.setEmail)
  const requestCode = useRequestLoginCode()
  const google = useLoginWithGoogle()
  const facebook = useLoginWithFacebook()
  const guest = usePlayAsGuest()
  const googleAvailable = isGoogleSignInAvailable()
  const facebookAvailable = isFacebookSignInAvailable()
  const social = googleAvailable || facebookAvailable
  // La connexion admise change d'écran : le bouton pressé reste en attente jusque-là.
  const googleSending = google.isPending || Boolean(google.data)
  const facebookSending = facebook.isPending || Boolean(facebook.data)
  const codeSending = requestCode.isPending || requestCode.isSuccess
  const guestSending = guest.isPending || Boolean(guest.data)
  const busy = googleSending || facebookSending || codeSending || guestSending
  useResetOnReturn(requestCode.reset)
  useResetOnReturn(google.reset)
  useResetOnReturn(facebook.reset)
  const socialError = signInErrorText(google.error ?? facebook.error)

  const { control, handleSubmit, formState } = useForm<LoginForm>({ resolver: zodResolver(loginSchema), mode: 'onChange', defaultValues: { email } })

  const submit = () => {
    void handleSubmit(({ email: value }) => {
      setEmail(value)
      requestCode.mutate(value, { onSuccess: () => router.push(reason ? '/account/code' : '/code') })
    })()
  }

  return (
    <Screen
      back={reason && t('topic.back')}
      onBack={() => router.back()}
      contentStyle={{
        flexGrow: 1,
        gap: tokens.space[6],
        paddingHorizontal: tokens.space[6],
        paddingTop: tokens.space[7],
        paddingBottom: tokens.space[6],
      }}
    >
      <Logo variant="lockup" size={32} />
      <View style={{ flex: 1, justifyContent: 'center', gap: tokens.space[3] }}>
        <Text variant="largeTitle" accessibilityRole="header">
          {t(reason ? GUEST_REASONS[reason].title : 'onboarding.login.title')}
        </Text>
        <Text color="muted">{t(reason ? GUEST_REASONS[reason].text : 'onboarding.login.subtitle')}</Text>
      </View>
      <View style={{ gap: tokens.space[3] }}>
        {googleAvailable && (
          <SocialButton
            provider="google"
            loading={googleSending}
            disabled={busy && !googleSending}
            onPress={() => {
              facebook.reset()
              google.mutate()
            }}
          />
        )}
        {facebookAvailable && (
          <SocialButton
            provider="facebook"
            loading={facebookSending}
            disabled={busy && !facebookSending}
            onPress={() => {
              google.reset()
              facebook.mutate()
            }}
          />
        )}
        {socialError && (
          <Text variant="caption" color="wrong" accessibilityLiveRegion="polite">
            {socialError}
          </Text>
        )}
        {social && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[4], paddingVertical: tokens.space[3] }}>
            <View style={{ flex: 1, height: HAIRLINE, backgroundColor: colors.border }} />
            <Text variant="caption" color="muted">
              {t('onboarding.login.or')}
            </Text>
            <View style={{ flex: 1, height: HAIRLINE, backgroundColor: colors.border }} />
          </View>
        )}
        <Controller
          control={control}
          name="email"
          render={({ field: { value, onChange, onBlur }, fieldState }) => (
            <Field
              accessibilityLabel={t('onboarding.login.email')}
              placeholder={t('onboarding.login.emailPlaceholder')}
              keyboardType="email-address"
              inputMode="email"
              autoComplete="email"
              textContentType="emailAddress"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="send"
              onSubmitEditing={submit}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={
                (fieldState.isTouched && value !== '' && fieldState.error?.message ? formError(fieldState.error.message) : undefined) ??
                signInErrorText(requestCode.error)
              }
            />
          )}
        />
        <Button full disabled={!formState.isValid || (busy && !codeSending)} loading={codeSending} onPress={submit}>
          {t('onboarding.login.sendCode')}
        </Button>
        {!reason && (
          <Button
            full
            variant="plain"
            tone="neutral"
            disabled={busy && !guestSending}
            loading={guestSending}
            onPress={() => guest.mutate(undefined, { onError: (error) => toastError(error, t('guest.playError')) })}
          >
            {t('guest.play')}
          </Button>
        )}
      </View>
      <LegalNotice />
    </Screen>
  )
}
