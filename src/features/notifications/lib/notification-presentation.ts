import type { NotificationItem } from '@joutio/client/account'
import { messageText } from '@joutio/client/chat'
import { t } from '@/lib/i18n'

/** Libellés de `joutio-web` (`notifications.row`). */
export function notificationTitle(notification: Pick<NotificationItem, 'type' | 'gameId' | 'topic' | 'emote' | 'quickReply'>, name: string) {
  switch (notification.type) {
    case 'FOLLOW':
      return t('mobile.notifications.followed', { name })
    case 'CHALLENGE_RECEIVED':
      return notification.gameId ? t('notifications.rematch', { name }) : t('notifications.challenge', { name })
    case 'CHALLENGE_DECLINED':
      return t('notifications.declined', { name })
    case 'CHALLENGE_ACCEPTED':
      return t('notifications.accepted', { name })
    case 'WIZZ':
      return t('notifications.wizz', { name })
    case 'OPPONENT_WAITING':
      return t('notifications.opponentWaiting', { name })
    case 'CHAT_MESSAGE':
      return notification.emote ? t('notifications.emote', { name }) : t('notifications.message', { name, message: messageText(notification, t) })
    case 'QUESTION_REPORTED':
      // Anonyme (`notifications.md`) : jamais le signalant.
      return t('result.questionReported')
    case 'TOPIC_UNPUBLISHED':
      return t('notifications.drafted')
    case 'TOPIC_MEMBER_ADDED':
      return notification.topic ? t('notifications.teamAdded', { name, topic: notification.topic.name }) : t('notifications.teamAddedSomeTopic', { name })
    case 'ACCOUNT_SUSPENDED':
      return t('notifications.suspended')
    case 'PLAYER_REPORTED':
      return t('notifications.playerReported')
    case 'PLAYER_REGISTERED':
      return t('notifications.playerRegistered', { name })
    case 'CONTENT_NOTICE_RECEIVED':
      return t('notifications.contentReported')
  }
}
