import { useLocalSearchParams } from 'expo-router'
import { router } from '@/shared/navigation/router'
import {
  buildQuestionPlan,
  draftFromQuestion,
  emptyDraft,
  useArchiveQuestion,
  useClearQuestionImage,
  useCloseQuestionReports,
  useCreateQuestion,
  useDeleteQuestion,
  useQuestionEditorScreen,
  useRestoreQuestion,
  useUpdateQuestionContent,
  useUpdateQuestionCorrectAnswer,
  useUpdateQuestionImage,
  type QuestionEditorScreen as QuestionEditorData,
  type QuestionOperation,
} from '@joutio/client/workshop'
import { useState } from 'react'
import { View } from 'react-native'
import {
  ArchiveIcon,
  ArrowCounterClockwiseIcon,
  Button,
  Dialog,
  FormScreen,
  ListGroup,
  ListRow,
  SectionHeader,
  Skeleton,
  Text,
  tokens,
  TrashIcon,
} from '@/design-system'
import { useCreationQuota, useWorkshopCommand } from '../hooks/use-authoring'
import { FrozenNotice } from './frozen-notice'
import { useQuestionForm } from './question-form'
import { useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'

export interface QuestionEditorRouteParams {
  topicId: string
  /** Vide : nouvelle question. */
  questionId?: string
  /** `1` : ouverte depuis un signalement, enregistrer clôt ses signalements ouverts. */
  resolveReports?: string
  [key: string]: string | undefined
}

/**
 * Éditeur de question (`creation.md` § 1 et § 2), en `FormScreen` : une nouvelle question s'ouvre vide, une question
 * existante attend sa lecture (`QuestionEditorScreen`) avant le formulaire.
 */
export function QuestionEditorScreen() {
  const params = useLocalSearchParams<QuestionEditorRouteParams>()
  const questionId = params.questionId || undefined
  const resolveReports = params.resolveReports === '1'
  if (!questionId) return <QuestionForm topicId={params.topicId} resolveReports={false} />
  return <ExistingQuestion topicId={params.topicId} questionId={questionId} resolveReports={resolveReports} />
}

function ExistingQuestion({ topicId, questionId, resolveReports }: { topicId: string; questionId: string; resolveReports: boolean }) {
  const t = useT()
  const screen = useQuestionEditorScreen(topicId, questionId)
  if (screen.data) return <QuestionForm topicId={topicId} original={screen.data} resolveReports={resolveReports} />
  return (
    <FormScreen
      title={t('workshop.question')}
      back={t('workshop.questions')}
      onBack={() => router.back()}
      footer={
        <Button full size="L" disabled>
          {t('settings.save')}
        </Button>
      }
    >
      {screen.isError ? (
        <View style={{ gap: tokens.space[4] }}>
          <Text variant="headline">{t('workshop.questionUnavailable')}</Text>
          <Text color="muted">{errorText(screen.error)}</Text>
          <Button onPress={() => void screen.refetch()}>{t('callback.retry')}</Button>
        </View>
      ) : (
        <View accessibilityLabel={t('home.loading')} style={{ gap: tokens.space[4] }}>
          <Skeleton shape="card" />
          <Skeleton shape="row" />
          <Skeleton shape="row" />
        </View>
      )}
    </FormScreen>
  )
}

/**
 * La question d'un sujet enregistré. Enregistrer s'active quand tout est rempli et que la question se modifie (`EDIT`) ;
 * seuls les champs modifiés partent, une action chacun. Ouverte depuis un signalement, l'enregistrement clôt ses
 * signalements ouverts.
 */
function QuestionForm({ topicId, original, resolveReports }: { topicId: string; original?: QuestionEditorData; resolveReports: boolean }) {
  const t = useT()
  const quota = useCreationQuota()
  const createQuestion = useCreateQuestion()
  const updateContent = useUpdateQuestionContent()
  const updateCorrectAnswer = useUpdateQuestionCorrectAnswer()
  const updateImage = useUpdateQuestionImage()
  const clearImage = useClearQuestionImage()
  const closeReports = useCloseQuestionReports()
  const archiveQuestion = useArchiveQuestion()
  const restoreQuestion = useRestoreQuestion()
  const deleteQuestion = useDeleteQuestion()
  const save = useWorkshopCommand({ success: resolveReports ? 'workshop.reportsClosed' : undefined, error: 'workshop.questionError' })
  const lifecycle = useWorkshopCommand({ error: 'workshop.lifecycleError' })
  const remove = useWorkshopCommand({ error: 'workshop.questionDeleteError' })
  const questionId = original?.questionId
  // Confirmations rendues dans cet écran : le `Modal` du `DialogHost` racine peut rester sous un écran présenté par iOS.
  const [confirm, setConfirm] = useState<'archive' | 'delete'>()

  const actions = original?.actions ?? []
  const mayEdit = !original || actions.includes('EDIT')

  /** Une écriture du plan, par son action. */
  const perform = (operation: QuestionOperation, id: string | undefined): Promise<unknown> => {
    switch (operation.kind) {
      case 'create':
        return createQuestion.mutateAsync({ path: { topicId }, body: operation.request })
      case 'content':
        return updateContent.mutateAsync({ path: { questionId: id ?? '', language: operation.language }, body: operation.request })
      case 'correctAnswer':
        return updateCorrectAnswer.mutateAsync({ path: { questionId: id ?? '' }, body: { correctAnswer: operation.correctAnswer } })
      case 'imageUrl':
        return operation.imageUrl === null
          ? clearImage.mutateAsync({ path: { questionId: id ?? '' } })
          : updateImage.mutateAsync({ path: { questionId: id ?? '' }, body: { url: operation.imageUrl } })
    }
  }

  const { handleSubmit, ready, tabs } = useQuestionForm({
    initial: original ? draftFromQuestion(original) : emptyDraft(),
    // Image enregistrée : une autre URL est une image choisie ici, dont la description devient obligatoire.
    savedImage: original?.imageUrl ?? undefined,
    after: (
      <>
        {original?.rejectionReason && <Text color="muted">{original.rejectionReason}</Text>}
        {original?.frozen && quota && <FrozenNotice quota={quota} />}
        {questionId && (actions.includes('ARCHIVE') || actions.includes('RESTORE') || actions.includes('DELETE')) && (
          // Cycle de vie, à l'écart de l'enregistrement ; archiver et supprimer passent toujours par une confirmation.
          <View style={{ gap: tokens.space[3] }}>
            <SectionHeader title={t('workshop.manage')} subtitle={actions.includes('ARCHIVE') ? t('workshop.manageHint') : undefined} />
            <ListGroup surface="surface">
              {actions.includes('ARCHIVE') && (
                <ListRow
                  icon={ArchiveIcon}
                  label={t('workshop.archiveQuestion')}
                  control="chevron"
                  disabled={lifecycle.pending || remove.pending}
                  onPress={() => setConfirm('archive')}
                  last={!actions.includes('DELETE')}
                />
              )}
              {actions.includes('RESTORE') && (
                <ListRow
                  icon={ArrowCounterClockwiseIcon}
                  label={t('workshop.restoreQuestion')}
                  control="chevron"
                  loading={lifecycle.pending}
                  onPress={() => lifecycle.leave(() => restoreQuestion.mutateAsync({ path: { questionId } }), router.back)}
                  last={!actions.includes('DELETE')}
                />
              )}
              {actions.includes('DELETE') && (
                <ListRow
                  icon={TrashIcon}
                  label={t('workshop.deleteQuestion')}
                  destructive
                  control="none"
                  disabled={lifecycle.pending || remove.pending}
                  onPress={() => setConfirm('delete')}
                  last
                />
              )}
            </ListGroup>
          </View>
        )}
      </>
    ),
  })

  const onSave = handleSubmit((values) => {
    const operations = buildQuestionPlan(original, values)
    if (operations.length === 0 && !resolveReports) return router.back()
    save.leave(async () => {
      // Une action après l'autre : un refus arrête le plan, l’écran reste ouvert sur le brouillon.
      for (const operation of operations) await perform(operation, questionId)
      if (resolveReports && questionId) await closeReports.mutateAsync({ path: { questionId }, body: { outcome: 'RESOLVED', note: null } })
    }, router.back)
  })

  return (
    <FormScreen
      title={t('workshop.question')}
      back={t('workshop.questions')}
      onBack={() => router.back()}
      fieldToolbar
      footer={
        <Button full size="L" loading={save.pending} disabled={!ready || !mayEdit || save.pending} onPress={() => void onSave()}>
          {t('settings.save')}
        </Button>
      }
      overlay={
        questionId && (
          <>
            <Dialog
              open={confirm === 'archive'}
              onClose={() => setConfirm(undefined)}
              title={t('workshop.archiveTitle')}
              message={t('workshop.archiveText')}
              icon={ArchiveIcon}
              actions={[
                {
                  label: t('workshop.archive'),
                  onPress: () => lifecycle.leave(() => archiveQuestion.mutateAsync({ path: { questionId }, body: { note: null } }), router.back),
                },
                { label: t('topic.cancel'), variant: 'plain' },
              ]}
            />
            <Dialog
              open={confirm === 'delete'}
              onClose={() => setConfirm(undefined)}
              title={t('workshop.deleteQuestionTitle')}
              message={t('workshop.deleteQuestionText')}
              tone="danger"
              icon={TrashIcon}
              actions={[
                {
                  label: t('workshop.delete'),
                  tone: 'destructive',
                  onPress: () => remove.leave(() => deleteQuestion.mutateAsync({ path: { questionId } }), router.back),
                },
                { label: t('topic.cancel'), variant: 'plain' },
              ]}
            />
          </>
        )
      }
      tabs={tabs}
    />
  )
}
