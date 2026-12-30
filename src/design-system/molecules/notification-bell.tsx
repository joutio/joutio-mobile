import { BellIcon } from '../icons'
import { BarButton } from '../atoms/bar-button'
import { useT } from '@/lib/i18n'

export interface NotificationBellProps {
  count?: number
  onPress: () => void
}
/** One visual and accessible count convention for every application header. */
export function NotificationBell({ count = 0, onPress }: NotificationBellProps) {
  const t = useT()
  return <BarButton icon={BellIcon} label={t('home.notifications')} badge={count > 0 ? count : undefined} onPress={onPress} />
}
