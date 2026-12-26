import { useQuestionReportScreen } from '@joutio/client/workshop'
import { useLocalSearchParams } from 'expo-router'
import { useEffect } from 'react'
import { View } from 'react-native'
import { Screen, Skeleton, tokens } from '@/design-system'
import { router } from '@/shared/navigation/router'
import { useT } from '@/lib/i18n'
import { toastError } from '@/lib/errors'

/**
 * Signalement ouvert depuis une notification : la notification ne porte que le signalement. Son écran
 * (`GET /api/screens/workshop/reports/{reportId}`) nomme le sujet et la question ; les Signalements de la question le
 * remplacent, le signalement mis en avant. En échec (disparu, hors ligne), l'écran se referme sur un toast qui dit pourquoi.
 */
export function ReportLinkScreen() {
  const t = useT()
  const { reportId, from } = useLocalSearchParams<{ reportId: string; from?: string }>()
  const screen = useQuestionReportScreen(reportId)
  const topicId = screen.data?.topic.topicId
  const questionId = screen.data?.question.questionId
  const error = screen.error
  useEffect(() => {
    if (topicId && questionId)
      router.replace({ pathname: '/workshop/[id]/reports/[questionId]', params: { id: topicId, questionId, highlight: reportId, from } })
    else if (error) {
      toastError(error)
      router.back()
    }
  }, [topicId, questionId, error, reportId, from])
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
