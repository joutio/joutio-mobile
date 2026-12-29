import { teamDossier, useQuestionReportsScreen } from '@joutio/client/workshop'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Button, FlagIcon } from '@/design-system'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { QuestionReportsView, type NeighbourProps } from './question-reports-view'

export interface QuestionReportsRouteParams {
  id: string
  questionId: string
  /** Signalement mis en avant (ouverture depuis une notification). */
  highlight?: string
  /** `notifications` : le retour nomme la boîte de réception. */
  from?: string
  /** Nom du sujet, déjà connu de l'écran précédent. */
  name?: string
  [key: string]: string | undefined
}

function Neighbour({ questionId, children }: NeighbourProps) {
  const { id } = useLocalSearchParams<QuestionReportsRouteParams>()
  const { data } = useQuestionReportsScreen(id, questionId)
  return children(data && teamDossier(data))
}

/** Signalements d'un sujet, pour son équipe (`QuestionReportsScreen`) : anonymes, les ouverts seuls. */
export function QuestionReportsScreen() {
  const t = useT()
  const { id: topicId, questionId, highlight, from, name } = useLocalSearchParams<QuestionReportsRouteParams>()
  const [current, setCurrent] = useState(questionId)
  const screen = useQuestionReportsScreen(topicId, current)
  const fromNotifications = from === 'notifications'
  return (
    <QuestionReportsView
      back={t(fromNotifications ? 'home.notifications' : 'workshop.moderation')}
      name={name}
      current={current}
      onSelect={setCurrent}
      dossier={screen.data && teamDossier(screen.data)}
      query={screen}
      queue={{ questions: screen.data?.queue ?? [] }}
      Neighbour={Neighbour}
      doneText={t('workshop.allDoneText')}
      highlight={highlight}
      after={
        fromNotifications && (
          <Button variant="plain" icon={FlagIcon} onPress={() => router.push({ pathname: '/workshop/[id]/moderation', params: { id: topicId, tab: 'reports' } })}>
            {t('mobile.authoring.allTopicReports')}
          </Button>
        )
      }
    />
  )
}
