import { useSessionScreen } from '@joutio/client/account'
import { useModerationQuestionScreen } from '@joutio/client/moderation'
import { staffDossier, teamDossier, useQuestionReportsScreen } from '@joutio/client/workshop'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Button, FlagIcon } from '@/design-system'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { QuestionReportsView, type NeighbourProps, type QuestionReportsViewProps } from './question-reports-view'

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

type ReportsProps = Pick<QuestionReportsViewProps, 'back' | 'name' | 'current' | 'onSelect' | 'doneText' | 'highlight' | 'after'>

function TeamNeighbour({ questionId, children }: NeighbourProps) {
  const { id } = useLocalSearchParams<QuestionReportsRouteParams>()
  const { data } = useQuestionReportsScreen(id, questionId)
  return children(data && teamDossier(data))
}

/** Pour l'équipe du sujet (`QuestionReportsScreen`) : anonymes, les ouverts seuls. */
function TeamReports(view: ReportsProps) {
  const { id } = useLocalSearchParams<QuestionReportsRouteParams>()
  const screen = useQuestionReportsScreen(id, view.current)
  return <QuestionReportsView {...view} dossier={screen.data && teamDossier(screen.data)} query={screen} queue={{ questions: screen.data?.queue ?? [] }} Neighbour={TeamNeighbour} />
}

function StaffNeighbour({ questionId, children }: NeighbourProps) {
  const { data } = useModerationQuestionScreen(questionId)
  return children(data && staffDossier(data))
}

/** Pour le staff (`moderation.md` § 4, `StaffQuestionScreen`) : les auteurs, les signalements clos et le menu ⋯. */
function StaffReports(view: ReportsProps) {
  const screen = useModerationQuestionScreen(view.current)
  return (
    <QuestionReportsView
      {...view}
      dossier={screen.data && staffDossier(screen.data)}
      query={screen}
      queue={{ questions: screen.data?.queue ?? [] }}
      Neighbour={StaffNeighbour}
      staffActions={screen.data?.actions ?? []}
      onOpenPlayer={(id) => router.push({ pathname: '/workshop/player/[id]', params: { id } })}
    />
  )
}

/** Signalements d'une question d'un sujet : le staff et l'équipe n'en lisent pas le même dossier. */
export function QuestionReportsScreen() {
  const t = useT()
  const { id: topicId, questionId, highlight, from, name } = useLocalSearchParams<QuestionReportsRouteParams>()
  const [current, setCurrent] = useState(questionId)
  const staff = useSessionScreen().data?.staff ?? false
  const Reports = staff ? StaffReports : TeamReports
  const fromNotifications = from === 'notifications'
  return (
    <Reports
      back={t(fromNotifications ? 'home.notifications' : 'workshop.moderation')}
      name={name}
      current={current}
      onSelect={setCurrent}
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
