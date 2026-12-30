import { useSessionScreen } from '@joutio/client/account'
import { emptyDraft, translationStatus, useNewTopic, workshopTopicName, type NewTopicQuestion } from '@joutio/client/workshop'
import { Redirect, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import {
  Button,
  Dialog,
  EmptyState,
  FloatingButton,
  FormScreen,
  ListChecksIcon,
  ListGroup,
  ListRow,
  PlusIcon,
  Screen,
  tokens,
  TrashIcon,
  useFloatingClearance,
} from '@/design-system'
import { useLanguage, useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { useCreationQuota } from '../hooks/use-authoring'
import { useQuestionForm } from './question-form'

/** Les questions d'un sujet pas encore enregistré. */
export function NewQuestionsScreen() {
  const t = useT()
  const language = useLanguage()
  const floatingClearance = useFloatingClearance()
  const names = useNewTopic((state) => state.names)
  const questions = useNewTopic((state) => state.questions)
  const quota = useCreationQuota()
  const staff = useSessionScreen().data?.staff ?? false
  // Au-delà du plafond, le serveur refuserait tout l'enregistrement ; le staff n'en a pas.
  const full = !staff && quota !== undefined && questions.length >= quota.maxQuestionsPerTopic
  return (
    <Screen
      title={t('workshop.questions')}
      back={workshopTopicName(names, language, t)}
      onBack={() => router.back()}
      contentStyle={{ gap: tokens.space[3], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[1], paddingBottom: floatingClearance }}
      floating={
        <FloatingButton icon={PlusIcon} disabled={full} onPress={() => router.push({ pathname: '/workshop/new/question', params: { key: '' } })}>
          {t('workshop.addQuestion')}
        </FloatingButton>
      }
    >
      {questions.length === 0 ? (
        <EmptyState icon={ListChecksIcon} title={t('workshop.noQuestion')} description={quota ? t('workshop.noQuestionText', { min: quota.minimumPlayableQuestions }) : undefined} />
      ) : (
        <View>
          <ListGroup surface="surface">
            {questions.map(({ key, draft }, index) => (
              <ListRow
                key={key}
                label={draft.texts.fr}
                sub={translationStatus(draft) === 'complete' ? t('workshop.translatedLower') : t('workshop.untranslatedLower')}
                control="chevron"
                onPress={() => router.push({ pathname: '/workshop/new/question', params: { key } })}
                last={index === questions.length - 1}
              />
            ))}
          </ListGroup>
        </View>
      )}
    </Screen>
  )
}

export function NewQuestionEditorScreen() {
  const { key } = useLocalSearchParams<{ key?: string }>()
  const [question] = useState(() => useNewTopic.getState().questions.find((it) => it.key === key))
  // La saisie ne survit pas à un redémarrage : la question demandée n'existe plus.
  if (key && !question) return <Redirect href="/workshop/new/questions" />
  return <NewQuestionForm question={question} />
}

function NewQuestionForm({ question }: { question?: NewTopicQuestion }) {
  const t = useT()
  const save = useNewTopic((state) => state.saveQuestion)
  const remove = useNewTopic((state) => state.removeQuestion)
  const [confirming, setConfirming] = useState(false)
  const { handleSubmit, ready, tabs } = useQuestionForm({
    initial: question?.draft ?? emptyDraft(),
    after: question && (
      <ListGroup surface="surface">
        <ListRow icon={TrashIcon} label={t('workshop.deleteQuestion')} destructive control="none" onPress={() => setConfirming(true)} last />
      </ListGroup>
    ),
  })
  const onSave = handleSubmit((draft) => {
    save(draft, question?.key)
    router.back()
  })

  return (
    <FormScreen
      title={t('workshop.question')}
      back={t('workshop.questions')}
      onBack={() => router.back()}
      fieldToolbar
      footer={
        <Button full size="L" disabled={!ready} onPress={() => void onSave()}>
          {t('settings.save')}
        </Button>
      }
      overlay={
        question && (
          <Dialog
            open={confirming}
            onClose={() => setConfirming(false)}
            title={t('workshop.deleteQuestionTitle')}
            message={t('workshop.deleteQuestionText')}
            tone="danger"
            icon={TrashIcon}
            actions={[
              {
                label: t('workshop.delete'),
                tone: 'destructive',
                onPress: () => {
                  remove(question.key)
                  router.back()
                },
              },
              { label: t('topic.cancel'), variant: 'plain' },
            ]}
          />
        )
      }
      tabs={tabs}
    />
  )
}
