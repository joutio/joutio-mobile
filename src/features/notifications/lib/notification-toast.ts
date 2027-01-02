import { seekerNotice, type NotificationItem } from '@joutio/client/account'
import { playerName } from '@joutio/client/player'
import { t } from '@/lib/i18n'
import { notificationTitle } from './notification-presentation'

/**
 * Ce que dit le toast d'une notification reçue. Ceux qui cherchent n'en ont qu'un par alerte, qui se remplace ; `null` devant Jouer : ils y sont déjà.
 */
export function notificationToast(notification: NotificationItem, inQuickMatch: boolean) {
  if (notification.type === 'PLAYER_SEEKING') {
    const { title, body } = seekerNotice(notification, t)
    return inQuickMatch ? null : { id: `seekers:${notification.sourceId}`, title, description: body }
  }
  return {
    id: `notification:${notification.notificationId}`,
    title: notificationTitle(notification, notification.actor ? playerName(notification.actor, t) : t('notifications.somePlayer')),
  }
}
