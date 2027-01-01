import { notificationTarget, useReadNotification, type NotificationLink } from '@joutio/client/account'
import { useCallback } from 'react'
import { toast } from '@/design-system'
import { useSessionStore } from '@/features/auth/session-store'
import { clearSession } from '@/lib/auth'
import { useT } from '@/lib/i18n'
import { readServerNow } from '@/lib/realtime/server-clock'
import { router } from '@/shared/navigation/router'

/**
 * Une seule action d'ouverture, quel que soit le point d'entrée (boîte, toast, push). La cible s'ouvre tout de suite :
 * un contenu disparu s'affiche dans l'écran visé (son propre état d'erreur), jamais par une lecture préalable.
 * `recipient` : le destinataire d'un push, qui peut ne plus être le joueur connecté.
 */
export function useOpenNotification() {
  const t = useT()
  const { mutate: markRead } = useReadNotification()
  return useCallback(
    async (notice: NotificationLink, recipient?: string) => {
      const session = useSessionStore.getState()
      if (!session.authenticated || (recipient !== undefined && recipient !== session.userId)) return
      const target = notificationTarget(notice, readServerNow())
      markRead({ path: { notificationId: notice.notificationId } })
      switch (target.kind) {
        case 'none':
          return
        case 'player':
          router.push({ pathname: '/home/player/[id]', params: { id: target.id } })
          return
        case 'social':
          router.navigate({ pathname: '/social', params: { tab: target.section } })
          return
        case 'room':
          router.push({ pathname: '/room/[roomId]', params: { roomId: target.id, fromPush: '1' } })
          return
        case 'quick-match':
          router.push('/quick-match')
          return
        // Le résultat d'abord : le retour du chat y mène, et l'adversaire y voit le joueur présent.
        case 'chat':
          router.push({ pathname: '/result/[gameId]', params: { gameId: target.gameId } })
          router.push({ pathname: '/result/[gameId]/chat', params: { gameId: target.gameId } })
          return
        // Tâches ciblées (`navigation.md`) : poussées par-dessus l'écran courant, hors onglets ; le retour y revient.
        case 'question-report':
          router.push({ pathname: '/workshop/reports/[reportId]', params: { reportId: target.reportId, from: 'notifications' } })
          return
        case 'player-report':
          router.push({ pathname: '/moderation/reports/[reportId]', params: { reportId: target.reportId, from: 'notifications' } })
          return
        case 'content-notice':
          router.push({ pathname: '/moderation/notices/[id]', params: { id: target.noticeId, from: 'notifications' } })
          return
        case 'topic':
          router.push({ pathname: '/workshop/[id]', params: { id: target.topicId } })
          return
        case 'suspended':
          await clearSession('suspended')
          return
        case 'fallback':
          if (target.social) router.navigate({ pathname: '/social', params: { tab: target.social } })
          else router.navigate('/home/notifications')
          toast.info(target.expired ? t('notifications.expired') : t('mobile.notifications.gone'))
      }
    },
    [markRead, t],
  )
}
