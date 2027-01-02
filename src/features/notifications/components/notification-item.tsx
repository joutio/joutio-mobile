import {
  ChatCircleIcon,
  CheckIcon,
  FlagIcon,
  LightningIcon,
  NotificationRow,
  ShieldWarningIcon,
  SwordIcon,
  UserPlusIcon,
  UsersThreeIcon,
  WarningIcon,
  XIcon,
  type Icon,
} from '@/design-system'
import { opensScreen, useDeleteNotification, type NotificationItem as Notification, type NotificationType, seekerNotice } from '@joutio/client/account'
import { playerName } from '@joutio/client/player'
import { notificationEmoteOf } from '@joutio/client/chat'
import { duration } from '@/features/challenges/lib/duration'
import { useT } from '@/lib/i18n'
import { readServerNow } from '@/lib/realtime/server-clock'
import { playerAvatar } from '@/shared/utils/avatar'
import { useOpenNotification } from '../hooks/use-open-notification'
import { relativeTime } from '../lib/notification-format'
import { notificationTitle } from '../lib/notification-presentation'
import { toastError } from '@/lib/errors'

/** Pictogramme des notifications sans joueur (système). */
const ICONS: Record<NotificationType, Icon> = {
  FOLLOW: UserPlusIcon,
  CHALLENGE_RECEIVED: SwordIcon,
  CHALLENGE_DECLINED: XIcon,
  CHALLENGE_ACCEPTED: CheckIcon,
  WIZZ: LightningIcon,
  PLAYER_SEEKING: LightningIcon,
  CHAT_MESSAGE: ChatCircleIcon,
  QUESTION_REPORTED: FlagIcon,
  TOPIC_UNPUBLISHED: WarningIcon,
  TOPIC_MEMBER_ADDED: UsersThreeIcon,
  ACCOUNT_SUSPENDED: ShieldWarningIcon,
  PLAYER_REPORTED: FlagIcon,
  PLAYER_REGISTERED: UserPlusIcon,
  CONTENT_NOTICE_RECEIVED: FlagIcon,
}

/** Défi reçu encore à jouer : non lu et pas expiré. Il remonte en tête de sa section. */
export const awaitingAnswer = (notification: Notification, now: number) =>
  notification.type === 'CHALLENGE_RECEIVED' && !notification.read && !(notification.expiresAt && Date.parse(notification.expiresAt) <= now)

/**
 * Une notification (`NotificationItem` du serveur) : joueur à l'origine, titre et contexte (sujet, échéance d'un défi
 * reçu). Toucher marque comme lue puis ouvre l'écran de l'action ; balayer supprime. Un signalement reste anonyme :
 * le serveur n'en donne jamais l'acteur.
 */
export function NotificationItem({ notification, last }: { notification: Notification; last: boolean }) {
  const t = useT()
  const open = useOpenNotification()
  const remove = useDeleteNotification()
  const { actor, topic } = notification
  const name = actor ? playerName(actor, t) : t('notifications.somePlayer')
  const now = readServerNow()
  const when =
    awaitingAnswer(notification, now) && notification.expiresAt
      ? t('challenges.expiresIn', { duration: duration(Date.parse(notification.expiresAt) - now) })
      : relativeTime(notification.createdAt, now)
  // Le titre d'un ajout à une équipe nomme déjà le sujet ; ceux qui cherchent peuvent en avoir deux.
  const context =
    notification.type === 'PLAYER_SEEKING' ? seekerNotice(notification, t).body : notification.type === 'TOPIC_MEMBER_ADDED' ? undefined : topic?.name
  const sub = context ? t('common.dotPair', { a: context, b: when }) : when

  return (
    <NotificationRow
      title={notificationTitle(notification, name)}
      sub={sub}
      icon={actor ? undefined : ICONS[notification.type]}
      player={actor ? { name, src: playerAvatar(actor) } : undefined}
      emote={notificationEmoteOf(notification) ?? undefined}
      unread={!notification.read}
      chevron={opensScreen(notification)}
      onPress={() => void open(notification)}
      deleting={remove.isPending && remove.variables?.path.notificationId === notification.notificationId}
      onDelete={() =>
        remove.mutate({ path: { notificationId: notification.notificationId } }, { onError: (error) => toastError(error, t('notifications.deleteError')) })
      }
      last={last}
    />
  )
}
