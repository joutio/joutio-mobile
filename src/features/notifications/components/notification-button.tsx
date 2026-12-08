import { router } from '@/shared/navigation/router'
import { NotificationBell } from '@/design-system'
import { useUnreadCount } from '@joutio/client/notifications'
import { useSessionUserId } from '@/features/auth'

export function NotificationButton() {
  const unread = useUnreadCount(useSessionUserId())
  return <NotificationBell count={unread.data?.unread} onPress={() => router.push('/home/notifications')} />
}
