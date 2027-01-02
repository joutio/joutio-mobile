import { router } from '@/shared/navigation/router'
import { NotificationBell } from '@/design-system'
import { useIsGuest } from '@/features/auth'
import { useShellScreen } from '@joutio/client/home'

/** La cloche ; rien n'attend un invité, il n'en a pas. */
export function NotificationButton() {
  const guest = useIsGuest()
  const unread = useShellScreen().data?.unreadNotifications
  if (guest) return null
  return <NotificationBell count={unread} onPress={() => router.push('/home/notifications')} />
}
