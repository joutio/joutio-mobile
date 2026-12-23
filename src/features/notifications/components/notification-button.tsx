import { router } from '@/shared/navigation/router'
import { NotificationBell } from '@/design-system'
import { useShellScreen } from '@joutio/client/home'

export function NotificationButton() {
  const unread = useShellScreen().data?.unreadNotifications
  return <NotificationBell count={unread} onPress={() => router.push('/home/notifications')} />
}
