import { zodResolver } from '@hookform/resolvers/zod'
import type { Language } from '@joutio/client/core/types'
import { frenchFilled, MAX_ALT, MAX_ANSWER, MAX_QUESTION, missingAlt, questionDraftSchema, translationStatus, type QuestionDraft } from '@joutio/client/workshop'
import { useState, type ReactNode } from 'react'
import { useForm, useFormState, useWatch } from 'react-hook-form'
import { View } from 'react-native'
import { AnswerEditorRow, Field, focusNextField, ImagePicker, ListGroup, RadioGroup, SectionHeader, Text, tokens } from '@/design-system'
import { pickImage, uploadImage } from '@/features/media/media-service'
import { toastError } from '@/lib/errors'
import { TRANSLATION_LABEL, useT } from '@/lib/i18n'
import { LANGUAGES } from './topic-sheets'

/** Image de question : 5:4, comme `QuestionBlock`. */
const QUESTION_IMAGE_ASPECT: [number, number] = [5, 4]

/**
 * La saisie d'une question (`creation.md` § 2), enregistrée ou non : image facultative, onglets Français / English, puis
 * la question, la description de l'image et les quatre réponses de la langue choisie ; « Juste » sur la bonne, commune
 * aux deux langues. `savedImage` : l'image déjà enregistrée ; une autre exige sa description. `after` : ce que l'écran
 * ajoute sous les réponses.
 */
export function useQuestionForm({ initial, savedImage, after }: { initial: QuestionDraft; savedImage?: string; after?: ReactNode }) {
  const t = useT()
  const form = useForm<QuestionDraft>({ resolver: zodResolver(questionDraftSchema(savedImage)), mode: 'onChange', defaultValues: initial })
  const { isValid } = useFormState({ control: form.control })
  const [texts, answersByLanguage, correct, imageUrl, alt] = useWatch({ control: form.control, name: ['texts', 'answers', 'correct', 'imageUrl', 'alt'] })
  const draft: QuestionDraft = { texts, answers: answersByLanguage, correct, imageUrl, alt }
  const validate = { shouldValidate: true }
  const [language, setLanguage] = useState<Language>('fr')
  // Avancement de l'envoi d'image (0 à 100) ; `undefined` hors envoi.
  const [progress, setProgress] = useState<number | undefined>(undefined)
  const uploading = progress !== undefined
  const english = translationStatus(draft)
  const filled = frenchFilled(draft)
  const altMissing = missingAlt(draft, imageUrl !== savedImage)
  const missingCorrect = filled && draft.correct === undefined

  const pick = async () => {
    const asset = await pickImage(QUESTION_IMAGE_ASPECT)
    if (!asset) return
    setProgress(0)
    try {
      const media = await uploadImage(asset, setProgress)
      form.setValue('imageUrl', media.url, validate)
    } catch (error) {
      toastError(error, t('settings.imageError'))
    } finally {
      setProgress(undefined)
    }
  }

  /** Les champs d'une langue ; la bonne réponse et l'image sont communes aux deux pages. */
  const fields = (code: Language) => {
    const text = draft.texts[code]
    const answers = draft.answers[code]
    return (
      <>
        <Text variant="caption" color={english === 'partial' ? 'wrong' : 'muted'}>
          {english === 'partial' ? t('workshop.englishPartial') : t('workshop.englishStatus', { status: t(TRANSLATION_LABEL[english]) })}
        </Text>
        <Field
          label={t(code === 'fr' ? 'workshop.questionFr' : 'workshop.questionEn')}
          placeholder={t(code === 'fr' ? 'workshop.questionPlaceholderFr' : 'workshop.questionPlaceholderEn')}
          hint={code === 'en' ? t('workshop.inFrench', { text: draft.texts.fr.trim() || '—' }) : undefined}
          multiline
          value={text}
          maxLength={MAX_QUESTION}
          counter={t('mobile.authoring.counter', { count: text.length, max: MAX_QUESTION })}
          onChangeText={(next) => form.setValue(`texts.${code}`, next, validate)}
        />
        {draft.imageUrl && (
          <Field
            label={t(code === 'fr' ? 'workshop.altFr' : 'workshop.altEn')}
            placeholder={t(code === 'fr' ? 'workshop.altPlaceholderFr' : 'workshop.altPlaceholderEn')}
            hint={code === 'fr' ? t('workshop.altHint') : t('workshop.inFrench', { text: draft.alt.fr.trim() || '—' })}
            error={altMissing && filled ? t('workshop.altMissing') : undefined}
            value={draft.alt[code]}
            maxLength={MAX_ALT}
            counter={t('mobile.authoring.counter', { count: draft.alt[code].length, max: MAX_ALT })}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={focusNextField}
            onChangeText={(next) => form.setValue(`alt.${code}`, next, validate)}
          />
        )}
        <View style={{ gap: tokens.space[3] }}>
          <SectionHeader title={t(code === 'fr' ? 'workshop.answersFr' : 'workshop.answersEn')} subtitle={t('workshop.answersHint')} />
          <RadioGroup label={t('workshop.correctAnswer')}>
            <ListGroup surface="surface">
              {answers.map((answer, index) => (
                <AnswerEditorRow
                  key={`${code}-${index}`}
                  index={index + 1}
                  label={t(code === 'fr' ? 'workshop.answerFr' : 'workshop.answerEn', { index: index + 1 })}
                  correctLabel={t(code === 'fr' ? 'workshop.answerCorrectFr' : 'workshop.answerCorrectEn', { index: index + 1 })}
                  value={answer}
                  maxLength={MAX_ANSWER}
                  placeholder={code === 'en' ? draft.answers.fr[index]?.trim() || undefined : undefined}
                  correct={draft.correct === index}
                  onChange={(next) => form.setValue(`answers.${code}.${index}`, next, validate)}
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
        {after}
      </>
    )
  }

  return {
    handleSubmit: form.handleSubmit,
    ready: isValid && !uploading,
    tabs: {
      label: t('settings.language'),
      value: language,
      onChange: setLanguage,
      header: (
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
      ),
      pages: LANGUAGES.map(({ value, label }) => ({ value, label, content: fields(value) })),
    },
  }
}
