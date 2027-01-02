import { Linking } from 'react-native'
import { Text } from '@/design-system'
import { config } from '@/lib/config'
import { useT } from '@/lib/i18n'

/** Lien vers une page légale du site public, dans une mention. */
function LegalLink({ path, children }: { path: '/terms' | '/privacy'; children: string }) {
  return (
    <Text
      variant="caption"
      color="muted"
      accessibilityRole="link"
      onPress={() => {
        Linking.openURL(`${config.siteUrl}${path}`).catch(() => undefined)
      }}
      style={{ textDecorationLine: 'underline' }}
    >
      {children}
    </Text>
  )
}

/** Mention légale sous la connexion. */
export function LegalNotice() {
  const t = useT()
  return (
    <Text variant="caption" color="muted" align="center">
      {t('onboarding.login.legalBefore')} <LegalLink path="/terms">{t('onboarding.login.terms')}</LegalLink> {t('onboarding.login.legalBetween')}{' '}
      <LegalLink path="/privacy">{t('onboarding.login.privacy')}</LegalLink>.
    </Text>
  )
}

/** Mention légale de « Jouer sans compte », sous un lien de salon. */
export function GuestLegalNotice() {
  const t = useT()
  return (
    <Text variant="caption" color="muted" align="center">
      {t('guest.joinLegal')}
      <LegalLink path="/terms">{t('onboarding.login.terms')}</LegalLink>.
    </Text>
  )
}
