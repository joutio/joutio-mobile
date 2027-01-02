import { BellIcon, ListRow } from '@/design-system'
import { useT } from '@/lib/i18n'
import { usePushPermission } from '../hooks/use-push-permission'

export function PushPermissionRow() {
  const t = useT()
  const { permission, failed, pending, activate } = usePushPermission()
  const label = failed
    ? t('mobile.notifications.push.retry')
    : permission === 'granted'
      ? t('mobile.notifications.push.allowed')
      : permission === 'denied'
        ? t('mobile.notifications.push.denied')
        : t('mobile.notifications.push.toEnable')
  return (
    <ListRow icon={BellIcon} label={t('mobile.notifications.push.system')} value={label} control="chevron" disabled={pending} onPress={() => void activate()} />
  )
}
