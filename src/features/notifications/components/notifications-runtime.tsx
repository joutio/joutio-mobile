import * as Notifications from 'expo-notifications'
import { useEffect, useRef } from 'react'
import { AppState } from 'react-native'
import { useSubscription } from '@joutio/client/core/realtime'
import { readPushedNotification, type PushedNotification } from '@joutio/client/notifications'
import { toast, useToastStore } from '@/design-system'
import { useSessionUserId } from '@/features/auth'
import { getUserId } from '@/lib/auth'
import { useOpenNotification } from '../hooks/use-open-notification'
import { createNotificationDeduplicator, shouldToast, type NotificationLink } from '../lib/notification-target'
import { notificationTitle } from '../lib/notification-presentation'
import { parsePushNotice } from '../lib/push-target'
import { useT } from '@/lib/i18n'

/**
 * Toasts des notifications reçues (`/topic/notifications/{userId}`), sur tous les écrans connectés. La pastille suit la
 * ressource `notification-inbox` ; la boîte se relit à l'ouverture. Ce runtime ne fait qu'annoncer.
 */
/** Le fait `NotificationCreatedEvent` poussé, réduit à ce qu'il faut pour l'annoncer et l'ouvrir. */
const linkOf = (pushed: PushedNotification): NotificationLink => ({
  notificationId: pushed.notificationId,
  type: pushed.type,
  sourceId: pushed.sourceId,
  gameId: pushed.gameId,
  expiresAt: pushed.expiresAt,
  topicId: pushed.topicId,
  actorId: pushed.actor?.playerId ?? null,
})

export function NotificationsRuntime() {
  const t = useT()
  const userId = useSessionUserId()
  const open = useOpenNotification()
  const dedupe = useRef(createNotificationDeduplicator())
  const notify = (notice: NotificationLink) => {
    if (!userId || userId !== getUserId() || !dedupe.current(notice.notificationId)) return
    if (!shouldToast(notice, AppState.currentState === 'active', useToastStore.getState().suspended > 0)) return
    toast.show({
      id: `notification:${notice.notificationId}`,
      title: notificationTitle(notice, t('notifications.somePlayer')),
      onPress: () => {
        void open(notice, userId)
      },
    })
  }
  const latest = useRef(notify)
  latest.current = notify
  useSubscription(userId ? `/topic/notifications/${userId}` : undefined, readPushedNotification, (pushed) => latest.current(linkOf(pushed)))

  // Secours au premier plan si le flux STOMP est momentanément déconnecté.
  useEffect(() => {
    const subscription = Notifications.addNotificationReceivedListener((notification) => {
      const notice = parsePushNotice(notification.request.content.data)
      if (!notice || notice.userId !== userId) return
      latest.current(notice)
    })
    return () => subscription.remove()
  }, [userId])
  return null
}
