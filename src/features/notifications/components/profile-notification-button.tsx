import { router } from 'expo-router'
import { BellIcon, ParallaxIconButton } from '@/design-system'
import { useUnreadCount } from '@joutio/client/notifications'
import { useSessionUserId } from '@/features/auth'
import { useT } from '@/lib/i18n'

/** Cloche posée sur l'image du Profil (`ParallaxIconButton`), avec le nombre de notifications non lues. */
export function ProfileNotificationButton() {
  const t = useT()
  const unread = useUnreadCount(useSessionUserId())
  return <ParallaxIconButton icon={BellIcon} label={t('home.notifications')} badge={unread.data?.unread} onPress={() => router.push('/home/notifications')} />
}
