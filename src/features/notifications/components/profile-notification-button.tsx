import { router } from 'expo-router'
import { BellIcon, ParallaxIconButton } from '@/design-system'
import { useShellScreen } from '@joutio/client/home'
import { useT } from '@/lib/i18n'

/** Cloche posée sur l'image du Profil (`ParallaxIconButton`), avec le nombre de notifications non lues. */
export function ProfileNotificationButton() {
  const t = useT()
  const unread = useShellScreen().data?.unreadNotifications
  return <ParallaxIconButton icon={BellIcon} label={t('home.notifications')} badge={unread} onPress={() => router.push('/home/notifications')} />
}
