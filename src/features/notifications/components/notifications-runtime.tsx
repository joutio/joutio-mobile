import { useNotificationToasts, type NotificationItem } from '@joutio/client/account'
import { usePathname } from 'expo-router'
import { useCallback } from 'react'
import { toast, useToastStore } from '@/design-system'
import { useAppVisible } from '@/lib/visibility'
import { useOpenNotification } from '../hooks/use-open-notification'
import { notificationToast } from '../lib/notification-toast'

/**
 * Toasts des notifications reçues (`/user/queue/notifications`), sur tous les écrans connectés, app au premier plan et
 * hors duel (toasts suspendus). La pastille et la boîte se relisent sur le signal `NOTIFICATIONS` du fil.
 */
export function NotificationsRuntime() {
  const open = useOpenNotification()
  const immersive = useToastStore((state) => state.suspended > 0)
  const visible = useAppVisible() && !immersive
  const inQuickMatch = usePathname().startsWith('/quick-match')
  const announce = useCallback(
    (notification: NotificationItem) => {
      const message = notificationToast(notification, inQuickMatch)
      if (message) toast.show({ ...message, onPress: () => void open(notification) })
    },
    [inQuickMatch, open],
  )
  useNotificationToasts(visible, announce)
  return null
}
