import { useQuestionReportScreen } from '@joutio/client/workshop'
import { useLocalSearchParams } from 'expo-router'
import { useEffect } from 'react'
import { View } from 'react-native'
import { Screen, Skeleton, toast, tokens } from '@/design-system'
import { router } from '@/shared/navigation/router'
import { useT } from '@/lib/i18n'

/**
 * Signalement ouvert depuis une notification : la notification ne porte que le signalement. Son écran
 * (`GET /api/screens/workshop/reports/{reportId}`) nomme le sujet et la question ; les Signalements de la question le
 * remplacent, le signalement mis en avant. Disparu, l'écran se referme sur un toast.
 */
export function ReportLinkScreen() {
  const t = useT()
  const { reportId, from } = useLocalSearchParams<{ reportId: string; from?: string }>()
  const screen = useQuestionReportScreen(reportId)
  const topicId = screen.data?.topic.topicId
  const questionId = screen.data?.question.questionId
  const failed = screen.isError
  useEffect(() => {
    if (topicId && questionId)
      router.replace({ pathname: '/workshop/[id]/reports/[questionId]', params: { id: topicId, questionId, highlight: reportId, from } })
    else if (failed) {
      toast.info(t('mobile.notifications.contentGone'))
      router.back()
    }
  }, [topicId, questionId, failed, reportId, from, t])
  return (
    <Screen scroll={false}>
      <View accessibilityLabel={t('home.loading')} style={{ gap: tokens.space[3], padding: tokens.space[5] }}>
        <Skeleton shape="card" style={{ height: 160 }} />
        <Skeleton shape="row" />
        <Skeleton shape="row" />
      </View>
    </Screen>
  )
}
