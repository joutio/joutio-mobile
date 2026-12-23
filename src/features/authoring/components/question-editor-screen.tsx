import { useLocalSearchParams } from 'expo-router'
import { router } from '@/shared/navigation/router'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  questionDraftSchema,
  MAX_ALT,
  MAX_ANSWER,
  MAX_QUESTION,
  buildQuestionPlan,
  draftFromQuestion,
  emptyDraft,
  frenchFilled,
  missingAlt,
  translationStatus,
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
  type QuestionDraft,
  type QuestionEditorScreen as QuestionEditorData,
  type QuestionOperation,
} from '@joutio/client/workshop'
import { useState, type ReactNode } from 'react'
import { useForm, useFormState, useWatch } from 'react-hook-form'
import { View } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  ArchiveIcon,
  ArrowCounterClockwiseIcon,
  Button,
  Dialog,
  AnswerEditorRow,
  Field,
  FIELD_TOOLBAR_HEIGHT,
  FieldToolbar,
  focusNextField,
  ImagePicker,
  ListGroup,
  ListRow,
  MobileTopBar,
  RadioGroup,
  SectionHeader,
  Segmented,
  Skeleton,
  Text,
  toast,
  tokens,
  TrashIcon,
  useTheme,
  TopBannerFrame,
  useScreenTopInset,
} from '@/design-system'
import { pickImage, uploadImage } from '@/features/media/media-service'
import type { Language } from '@joutio/client/core/types'
import { useCreationQuota, useWorkshopCommand } from '../hooks/use-authoring'
import { FrozenNotice } from './frozen-notice'
import { LANGUAGES } from './topic-sheets'
import { TRANSLATION_LABEL, useT } from '@/lib/i18n'

/** Image de question : 5:4, comme `QuestionBlock`. */
const QUESTION_IMAGE_ASPECT: [number, number] = [5, 4]

export interface QuestionEditorRouteParams {
  topicId: string
  /** Vide : nouvelle question. */
  questionId?: string
  /** `1` : ouverte depuis un signalement, enregistrer clôt ses signalements ouverts. */
  resolveReports?: string
  [key: string]: string | undefined
}

/** Le cadre de la modale : la barre (Annuler, Enregistrer) et son contenu. */
function EditorFrame({ bar, children }: { bar: ReactNode; children: ReactNode }) {
  const { colors } = useTheme()
  const screenTop = useScreenTopInset()
  return (
    <TopBannerFrame style={{ backgroundColor: colors.bg }}>
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: screenTop }}>
        {bar}
        {children}
      </View>
    </TopBannerFrame>
  )
}

/**
 * Éditeur de question (`creation.md` § 1 et § 2), en modale : une nouvelle question s'ouvre vide, une question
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
    <EditorFrame bar={<MobileTopBar variant="modal" title={t('workshop.question')} cancel={t('topic.cancel')} onCancel={() => router.back()} />}>
      {screen.isError ? (
        <View style={{ gap: tokens.space[4], padding: tokens.space[5] }}>
          <Text variant="headline">{t('workshop.questionUnavailable')}</Text>
          <Text color="muted">{t('workshop.questionUnavailableText')}</Text>
          <Button onPress={() => void screen.refetch()}>{t('callback.retry')}</Button>
        </View>
      ) : (
        <View accessibilityLabel={t('home.loading')} style={{ gap: tokens.space[4], padding: tokens.space[5] }}>
          <Skeleton shape="card" />
          <Skeleton shape="row" />
          <Skeleton shape="row" />
        </View>
      )}
    </EditorFrame>
  )
}

/**
 * Le formulaire : image facultative, onglets Français / English, puis la question, la description de l'image et les
 * quatre réponses de la langue choisie ; « Juste » sur la bonne, commune aux deux langues. Enregistrer s'active quand
 * tout est rempli et que la question se modifie (`EDIT`) ; seuls les champs modifiés partent, une action chacun.
 * Ouverte depuis un signalement, l'enregistrement clôt ses signalements ouverts.
 */
function QuestionForm({ topicId, original, resolveReports }: { topicId: string; original?: QuestionEditorData; resolveReports: boolean }) {
  const t = useT()
  const insets = useSafeAreaInsets()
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
  // Image enregistrée : une autre URL est une image choisie ici, dont la description devient obligatoire.
  const form = useForm<QuestionDraft>({
    resolver: zodResolver(questionDraftSchema(original?.imageUrl ?? undefined)),
    mode: 'onChange',
    defaultValues: original ? draftFromQuestion(original) : emptyDraft(),
  })
  const { isValid } = useFormState({ control: form.control })
  const [texts, answersByLanguage, correct, imageUrl, alt] = useWatch({ control: form.control, name: ['texts', 'answers', 'correct', 'imageUrl', 'alt'] })
  const draft: QuestionDraft = { texts, answers: answersByLanguage, correct, imageUrl, alt }
  const validate = { shouldValidate: true }
  const [language, setLanguage] = useState<Language>('fr')
  const imageChanged = imageUrl !== (original?.imageUrl ?? undefined)
  // Avancement de l'envoi d'image (0 à 100) ; `undefined` hors envoi.
  const [progress, setProgress] = useState<number | undefined>(undefined)
  const uploading = progress !== undefined
  // Confirmations rendues dans cet écran : le `Modal` du `DialogHost` racine reste sous une modale plein écran iOS.
  const [confirm, setConfirm] = useState<'archive' | 'delete'>()

  const actions = original?.actions ?? []
  const english = translationStatus(draft)
  const filled = frenchFilled(draft)
  const altMissing = missingAlt(draft, imageChanged)
  const mayEdit = !original || actions.includes('EDIT')
  const ready = isValid && !uploading && mayEdit
  const missingCorrect = filled && draft.correct === undefined
  const text = draft.texts[language]
  const answers = draft.answers[language]

  const pick = async () => {
    const asset = await pickImage(QUESTION_IMAGE_ASPECT)
    if (!asset) return
    setProgress(0)
    try {
      const media = await uploadImage(asset, setProgress)
      form.setValue('imageUrl', media.url, validate)
    } catch {
      toast.error(t('settings.imageError'), { description: t('mobile.authoring.imageFormat') })
    } finally {
      setProgress(undefined)
    }
  }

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

  const onSave = form.handleSubmit((values) => {
    const operations = buildQuestionPlan(original, values)
    if (operations.length === 0 && !resolveReports) return router.back()
    save.run(async () => {
      // Une action après l'autre : un refus arrête le plan, la modale reste ouverte sur le brouillon.
      for (const operation of operations) await perform(operation, questionId)
      if (resolveReports && questionId) await closeReports.mutateAsync({ path: { questionId }, body: { outcome: 'RESOLVED', note: null } })
    }, router.back)
  })

  return (
    <EditorFrame
      bar={
        <MobileTopBar
          variant="modal"
          title={t('workshop.question')}
          cancel={t('topic.cancel')}
          confirm={t('settings.save')}
          confirmLoading={save.pending}
          confirmDisabled={!ready || save.pending}
          onCancel={() => router.back()}
          onConfirm={() => void onSave()}
        />
      }
    >
      <KeyboardAwareScrollView
        // Le champ actif reste au-dessus de la barre ‹ › OK.
        bottomOffset={tokens.space[6] + FIELD_TOOLBAR_HEIGHT}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          gap: tokens.space[4],
          paddingHorizontal: tokens.space[5],
          paddingTop: tokens.space[2],
          paddingBottom: insets.bottom + tokens.space[7],
        }}
      >
        <ImagePicker
          image={draft.imageUrl}
          hint={uploading ? t('media.uploadingPercent', { percent: progress }) : t('workshop.imageHint')}
          progress={progress}
          onPick={() => void pick()}
          onRemove={() => {
            form.setValue('imageUrl', undefined, validate)
            form.setValue('alt', { fr: '', en: '' }, validate)
          }}
        />
        <View style={{ gap: tokens.space[2] }}>
          <Segmented<Language> label={t('settings.language')} options={LANGUAGES} value={language} onChange={setLanguage} />
          <Text variant="caption" color={english === 'partial' ? 'wrong' : 'muted'}>
            {english === 'partial' ? t('workshop.englishPartial') : t('workshop.englishStatus', { status: t(TRANSLATION_LABEL[english]) })}
          </Text>
        </View>
        <Field
          key={language}
          label={language === 'fr' ? t('workshop.question') : t('workshop.questionEnglish')}
          placeholder={language === 'fr' ? t('workshop.questionPlaceholder') : 'Ask your question'}
          hint={language === 'en' ? t('workshop.inFrench', { text: draft.texts.fr.trim() || '—' }) : undefined}
          multiline
          value={text}
          maxLength={MAX_QUESTION}
          counter={t('mobile.authoring.counter', { count: text.length, max: MAX_QUESTION })}
          onChangeText={(next) => form.setValue(`texts.${language}`, next, validate)}
        />
        {draft.imageUrl && (
          <Field
            key={`alt-${language}`}
            label={language === 'fr' ? t('workshop.alt') : t('workshop.altEnglish')}
            placeholder={language === 'fr' ? t('workshop.altPlaceholder') : 'What the image shows'}
            hint={language === 'fr' ? t('workshop.altHint') : t('workshop.inFrench', { text: draft.alt.fr.trim() || '—' })}
            error={language === 'fr' && altMissing && filled ? t('workshop.altMissing') : undefined}
            value={draft.alt[language]}
            maxLength={MAX_ALT}
            counter={t('mobile.authoring.counter', { count: draft.alt[language].length, max: MAX_ALT })}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={focusNextField}
            onChangeText={(next) => form.setValue(`alt.${language}`, next, validate)}
          />
        )}
        <View style={{ gap: tokens.space[3] }}>
          <SectionHeader title={language === 'fr' ? t('workshop.answers') : t('workshop.answersEnglish')} subtitle={t('workshop.answersHint')} />
          <RadioGroup label={t('workshop.correctAnswer')}>
            <ListGroup surface="surface">
              {answers.map((answer, index) => (
                <AnswerEditorRow
                  key={`${language}-${index}`}
                  index={index + 1}
                  value={answer}
                  maxLength={MAX_ANSWER}
                  placeholder={language === 'en' ? draft.answers.fr[index]?.trim() || undefined : undefined}
                  correct={draft.correct === index}
                  onChange={(next) => form.setValue(`answers.${language}.${index}`, next, validate)}
                  onMarkCorrect={() => form.setValue('correct', index, validate)}
                  // Réponses 1 à 3 : « Suivant » passe à la réponse d'après ; la dernière ferme le clavier.
                  returnKeyType={index === answers.length - 1 ? 'done' : 'next'}
                  submitBehavior={index === answers.length - 1 ? 'blurAndSubmit' : 'submit'}
                  onSubmitEditing={index === answers.length - 1 ? undefined : focusNextField}
                  last={index === answers.length - 1}
                />
              ))}
            </ListGroup>
          </RadioGroup>
          {missingCorrect && (
            <Text variant="caption" color="wrong">
              {t('workshop.correctMissing')}
            </Text>
          )}
        </View>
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
                  onPress={() => setConfirm('archive')}
                  last={!actions.includes('DELETE')}
                />
              )}
              {actions.includes('RESTORE') && (
                <ListRow
                  icon={ArrowCounterClockwiseIcon}
                  label={t('workshop.restoreQuestion')}
                  control="chevron"
                  onPress={() => {
                    lifecycle.run(() => restoreQuestion.mutateAsync({ path: { questionId } }))
                    router.back()
                  }}
                  last={!actions.includes('DELETE')}
                />
              )}
              {actions.includes('DELETE') && (
                <ListRow icon={TrashIcon} label={t('workshop.deleteQuestion')} destructive control="none" onPress={() => setConfirm('delete')} last />
              )}
            </ListGroup>
          </View>
        )}
      </KeyboardAwareScrollView>
      <FieldToolbar />
      {questionId && (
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
                onPress: () => {
                  lifecycle.run(() => archiveQuestion.mutateAsync({ path: { questionId }, body: { note: null } }))
                  router.back()
                },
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
                onPress: () => {
                  remove.run(() => deleteQuestion.mutateAsync({ path: { questionId } }))
                  router.back()
                },
              },
              { label: t('topic.cancel'), variant: 'plain' },
            ]}
          />
        </>
      )}
    </EditorFrame>
  )
}
