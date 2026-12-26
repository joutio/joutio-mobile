import { zodResolver } from '@hookform/resolvers/zod'
import { router } from '@/shared/navigation/router'
import { Controller, useForm } from 'react-hook-form'
import { View } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { loginSchema } from '@joutio/client/account'
import type { z } from 'zod'
import { Button, Field, HAIRLINE, Logo, SocialButton, Text, tokens, useTheme } from '@/design-system'
import { useLoginEmailStore } from '../login-email-store'
import { useLoginWithFacebook, useLoginWithGoogle, useRequestLoginCode } from '../hooks/use-login'
import { isFacebookSignInAvailable } from '../lib/facebook'
import { isGoogleSignInAvailable } from '../lib/google'
import { LegalNotice } from './legal-notice'
import { formError, useT } from '@/lib/i18n'
import { useResetOnReturn } from '@/shared/hooks/use-reset-on-return'
import { signInErrorText } from '../lib/sign-in-error'

type LoginForm = z.infer<typeof loginSchema>

/** Connexion : fournisseurs sociaux, puis e-mail et code. Pas de mot de passe. */
export function LoginScreen() {
  const t = useT()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const email = useLoginEmailStore((state) => state.email)
  const setEmail = useLoginEmailStore((state) => state.setEmail)
  const requestCode = useRequestLoginCode()
  const google = useLoginWithGoogle()
  const facebook = useLoginWithFacebook()
  const googleAvailable = isGoogleSignInAvailable()
  const facebookAvailable = isFacebookSignInAvailable()
  const social = googleAvailable || facebookAvailable
  // La connexion admise change d'écran : le bouton pressé reste en attente jusque-là.
  const googleSending = google.isPending || Boolean(google.data)
  const facebookSending = facebook.isPending || Boolean(facebook.data)
  const codeSending = requestCode.isPending || requestCode.isSuccess
  const busy = googleSending || facebookSending || codeSending
  useResetOnReturn(requestCode.reset)
  useResetOnReturn(google.reset)
  useResetOnReturn(facebook.reset)
  const socialError = signInErrorText(google.error ?? facebook.error)

  const { control, handleSubmit, formState } = useForm<LoginForm>({ resolver: zodResolver(loginSchema), mode: 'onChange', defaultValues: { email } })

  const submit = () => {
    void handleSubmit(({ email: value }) => {
      setEmail(value)
      requestCode.mutate(value, { onSuccess: () => router.push('/code') })
    })()
  }

  return (
    <KeyboardAwareScrollView
      bottomOffset={tokens.space[5]}
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{
        flexGrow: 1,
        gap: tokens.space[6],
        paddingHorizontal: tokens.space[6],
        paddingTop: insets.top + tokens.space[7],
        paddingBottom: insets.bottom + tokens.space[6],
      }}
    >
      <Logo variant="lockup" size={32} />
      <View style={{ flex: 1, justifyContent: 'center', gap: tokens.space[3] }}>
        <Text variant="largeTitle" accessibilityRole="header">
          {t('onboarding.login.title')}
        </Text>
        <Text color="muted">{t('onboarding.login.subtitle')}</Text>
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
      </View>
      <LegalNotice />
    </KeyboardAwareScrollView>
  )
}
