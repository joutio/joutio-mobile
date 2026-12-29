import {
  MODERATION_QUESTION_FILTERS,
  moderationQueue,
  useModerationQuestionScreen,
  useModerationQuestionsScreen,
  type ModerationQuestionFilter,
  type ModerationQuestionSort,
} from '@joutio/client/moderation'
import { staffDossier } from '@joutio/client/workshop'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { QuestionReportsView, type NeighbourProps } from '@/features/authoring'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'

function Neighbour({ questionId, children }: NeighbourProps) {
  const { data } = useModerationQuestionScreen(questionId)
  return children(data && staffDossier(data))
}

/**
 * Dossier d'une question signalée, pour le staff (`moderation.md` § 4) : l'écran Signalements de l'atelier, avec l'auteur de
 * chaque signalement, les signalements clos et le menu ⋯. La file est la liste d'où l'on vient (`filter`, `sort`).
 */
export function ModerationQuestionScreen() {
  const t = useT()
  const { questionId, filter, sort } = useLocalSearchParams<{ questionId: string; filter: ModerationQuestionFilter; sort: ModerationQuestionSort }>()
  const [current, setCurrent] = useState(questionId)
  const list = useModerationQuestionsScreen({ ...MODERATION_QUESTION_FILTERS.find(({ value }) => value === filter)?.query, sort })
  const screen = useModerationQuestionScreen(current)
  const queue = moderationQueue(list.data?.pages)

  // La suite de la liste se lit avant d'en balayer la dernière question chargée.
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = list
  const nearEnd = queue.questions.indexOf(current) >= queue.questions.length - 2
  useEffect(() => {
    if (nearEnd && hasNextPage && !isFetching && !isFetchNextPageError) void fetchNextPage()
  }, [nearEnd, hasNextPage, isFetching, isFetchNextPageError, fetchNextPage])

  return (
    <QuestionReportsView
      back={t('workshop.questions')}
      current={current}
      onSelect={setCurrent}
      dossier={screen.data && staffDossier(screen.data)}
      query={screen}
      queue={queue}
      Neighbour={Neighbour}
      doneText={t('moderation.queueDoneText')}
      staffActions={screen.data?.actions ?? []}
      onOpenPlayer={(id) => router.push({ pathname: '/moderation/player/[id]', params: { id } })}
    />
  )
}
