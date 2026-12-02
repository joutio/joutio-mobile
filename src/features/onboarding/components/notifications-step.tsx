import { requestPushPermission } from '@/features/notifications/lib/expo-push'
import { router } from '@/shared/navigation/router'
import { useState } from 'react'
import { View } from 'react-native'
import { ArrowCounterClockwiseIcon, BellRingingIcon, Button, LightningIcon, ListRow, Text, tokens, UserPlusIcon, useTheme } from '@/design-system'
import { useCompleteOnboarding } from '@joutio/client/onboarding'
import { useOnboardingStore } from '../onboarding-store'
import { Steps } from './steps'
import { useT } from '@/lib/i18n'
import { useSessionUserId } from '@/features/auth'

/** Notifications : « Activer » ouvre l'alerte système, « Plus tard » passe à la suite. */
export function NotificationsStep() {
  const t = useT()
  const { colors, radius } = useTheme()
  const skipped = useOnboardingStore((state) => state.skipped)
  const complete = useCompleteOnboarding(useSessionUserId() ?? '')
  const [asking, setAsking] = useState(false)

  // Après « Passer » : pas de premier thème, l'onboarding se termine ici.
  const next = () => {
    if (skipped) complete.mutate(undefined)
    else router.push('/first-topic')
  }

  const enable = async () => {
    setAsking(true)
    try {
      await requestPushPermission()
    } catch {
      // Refus ou indisponible : le réglage reste modifiable plus tard.
    } finally {
      setAsking(false)
      next()
    }
  }

  return (
    <Steps
      index={1}
      footer={
        <View style={{ gap: tokens.space[3] }}>
          <Text variant="caption" color="muted" align="center">
            {t('mobile.onboarding.notifHint')}
          </Text>
          <Button full loading={asking || complete.isPending} onPress={enable}>
            {t('onboarding.notifications.enable')}
          </Button>
          <Button full variant="plain" tone="neutral" disabled={complete.isPending} onPress={next}>
            {t('onboarding.notifications.later')}
          </Button>
        </View>
      }
    >
      <View style={{ alignItems: 'center', gap: tokens.space[4], paddingTop: tokens.space[6] }}>
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: radius.lg,
            backgroundColor: colors.accent,
            alignItems: 'center',
            justifyContent: 'center',
            transform: [{ rotate: '-6deg' }],
          }}
        >
          <BellRingingIcon size={32} weight="fill" color={colors.onAccent} />
        </View>
        <Text variant="title1" align="center" accessibilityRole="header">
          {t('onboarding.notifications.title')}
        </Text>
        <Text color="muted" align="center" style={{ maxWidth: 320 }}>
          {t('onboarding.notifications.subtitle')}
        </Text>
      </View>
      <View style={{ borderRadius: radius.lg, backgroundColor: colors.surface, overflow: 'hidden' }}>
        <ListRow icon={LightningIcon} label={t('onboarding.notifications.challenge')} control="none" />
        <ListRow icon={ArrowCounterClockwiseIcon} label={t('onboarding.notifications.rematch')} control="none" />
        <ListRow icon={UserPlusIcon} label={t('onboarding.notifications.follower')} control="none" last />
      </View>
    </Steps>
  )
}
