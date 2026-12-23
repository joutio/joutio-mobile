import { useNotificationToasts, type NotificationItem } from '@joutio/client/account'
import { useCallback } from 'react'
import { toast, useToastStore } from '@/design-system'
import { useT } from '@/lib/i18n'
import { useAppVisible } from '@/lib/visibility'
import { useOpenNotification } from '../hooks/use-open-notification'
import { notificationTitle } from '../lib/notification-presentation'

/**
 * Toasts des notifications reçues (`/user/queue/notifications`), sur tous les écrans connectés, app au premier plan et
 * hors duel (toasts suspendus). La pastille et la boîte se relisent sur le signal `NOTIFICATIONS` du fil.
 */
export function NotificationsRuntime() {
  const t = useT()
  const open = useOpenNotification()
  const immersive = useToastStore((state) => state.suspended > 0)
  const visible = useAppVisible() && !immersive
  const announce = useCallback(
    (notification: NotificationItem) =>
      toast.show({
        id: `notification:${notification.notificationId}`,
        title: notificationTitle(notification, notification.actor?.pseudonym ?? t('notifications.somePlayer')),
        onPress: () => void open(notification),
      }),
    [open, t],
  )
  useNotificationToasts(visible, announce)
  return null
}
