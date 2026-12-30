import { moderationWaiting, useModerationHomeScreen } from '@joutio/client/moderation'
import { BarButton, GavelIcon } from '@/design-system'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'

/** Pour le staff, dans la barre du Profil : Modération, et tout ce qui y attend. */
export function ModerationButton() {
  const t = useT()
  const waiting = useModerationHomeScreen().data
  return (
    <BarButton
      icon={GavelIcon}
      label={t('moderation.title')}
      reports={waiting && moderationWaiting(waiting)}
      onPress={() => router.push('/moderation')}
    />
  )
}
