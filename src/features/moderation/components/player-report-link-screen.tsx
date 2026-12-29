import { usePlayerReportScreen } from '@joutio/client/moderation'
import { useLocalSearchParams } from 'expo-router'
import { useEffect } from 'react'
import { View } from 'react-native'
import { Screen, Skeleton, tokens } from '@/design-system'
import { toastError } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'

/**
 * Joueur signalé, ouvert depuis une notification : elle ne porte que le signalement, son dossier nomme le joueur et le remplace. En
 * échec (signalement effacé, hors ligne), l'écran se referme sur un toast qui dit pourquoi.
 */
export function PlayerReportLinkScreen() {
  const t = useT()
  const { reportId, from } = useLocalSearchParams<{ reportId: string; from?: 'notifications' }>()
  const { data, error } = usePlayerReportScreen(reportId)
  const userId = data?.account.userId
  useEffect(() => {
    if (userId) router.replace({ pathname: '/moderation/players/[userId]', params: { userId, from } })
    else if (error) {
      toastError(error)
      router.back()
    }
  }, [userId, error, from])
  return (
    <Screen scroll={false}>
      <View accessible accessibilityLabel={t('common.loading')} style={{ gap: tokens.space[6], padding: tokens.space[5] }}>
        <Skeleton shape="card" />
        <Skeleton shape="card" />
      </View>
    </Screen>
  )
}
