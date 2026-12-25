import { zodResolver } from '@hookform/resolvers/zod'
import type { Language } from '@joutio/client/core/types'
import { titleLabel } from '@joutio/client/topics'
import {
  changedTitleLanguages,
  createTopicSchema,
  MAX_DESCRIPTION,
  MAX_NAME,
  MAX_REJECT,
  rejectQuestionSchema,
  TITLE_MAX_LENGTH,
  tierTitlesOf,
  titlesDraft,
  topicDescriptionsSchema,
  topicNamesSchema,
  topicTitlesSchema,
  useClearTopicDescription,
  useCreateTopic,
  useRejectQuestion,
  useUpdateTopicDescription,
  useUpdateTopicName,
  useUpdateTopicTitles,
  useWorkshopTopicScreen,
  type Localized,
  type TitleLanguage,
  type TitlesDraft,
  type WorkshopTopicScreen,
} from '@joutio/client/workshop'
import { useLocalSearchParams } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { Controller, useForm, useFormState, useWatch } from 'react-hook-form'
import { View } from 'react-native'
import { Badge, Button, Field, FormScreen, ListGroup, ListRow, Notice, Skeleton, Text, toCategoryCode, tokens } from '@/design-system'
import { formatNumber } from '@/features/topic/lib/format'
import { tierKey, useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { useSameNameTopic, useWorkshopCommand } from '../hooks/use-authoring'
import { openMyTopic } from './my-topics-list'
import { LANGUAGES, UniverseSheet, universeLabel } from './topic-sheets'

/**
 * Formulaires de l'atelier, chacun son écran (`formulaires.md` § FormScreen) : jamais une feuille. Retour après succès ;
 * un refus de plafond ouvre la feuille Premium, comme partout dans l'atelier.
 */
const back = () => router.back()

/** Nouveau sujet : le nom et l'univers suffisent, le reste se règle sur la page du sujet. */
export function NewTopicScreen() {
  const t = useT()
  const createTopic = useCreateTopic()
  const create = useWorkshopCommand({ error: 'workshop.createError' })
  const form = useForm({ resolver: zodResolver(createTopicSchema), mode: 'onChange', defaultValues: { name: '', category: 'GENERAL' } })
  const [name, categoryValue] = useWatch({ control: form.control, name: ['name', 'category'] })
  const category = toCategoryCode(categoryValue)
  const sameName = useSameNameTopic(name)
  const [universeOpen, setUniverseOpen] = useState(false)
  const submit = form.handleSubmit((values) => {
    const code = toCategoryCode(values.category)
    let topicId = ''
    create.leave(
      async () => {
        topicId = (await createTopic.mutateAsync({ body: { names: { fr: values.name }, description: null, category: code, bannerUrl: null } })).topicId
      },
      () => {
        // Le formulaire laisse sa place à la page du sujet.
        router.back()
        openMyTopic({ topicId, name: values.name, category: code, bannerUrl: null })
      },
    )
  })
  return (
    <FormScreen
      title={t('workshop.newTopic')}
      back={t('nav.home')}
      onBack={back}
      overlay={
        <UniverseSheet
          open={universeOpen}
          value={category}
          onClose={() => setUniverseOpen(false)}
          onChange={(code) => form.setValue('category', code, { shouldValidate: true })}
        />
      }
      footer={
        <Button full size="L" loading={create.pending} disabled={!form.formState.isValid} onPress={() => void submit()}>
          {t('workshop.createDraft')}
        </Button>
      }
    >
      <Controller
        control={form.control}
        name="name"
        render={({ field }) => (
          <Field
            label={t('workshop.nameFr')}
            placeholder={t('workshop.namePlaceholderFr')}
            value={field.value}
            maxLength={MAX_NAME}
            counter={t('mobile.authoring.counter', { count: field.value.length, max: MAX_NAME })}
            onChangeText={field.onChange}
          />
        )}
      />
      {sameName && (
        <Notice
          tone="warning"
          title={t('workshop.duplicateName')}
          message={sameName.name}
          action={{
            label: t('workshop.duplicateNameOpen'),
            onPress: () => {
              router.back()
              router.push({ pathname: '/home/topic/[id]', params: { id: sameName.topicId } })
            },
          }}
        />
      )}
      <ListGroup surface="surface">
        <ListRow label={t('topics.universes')} control="chevron" value={universeLabel(category)} onPress={() => setUniverseOpen(true)} last />
      </ListGroup>
      <Text variant="caption" color="muted">
        {t('workshop.newTopicText')}
      </Text>
    </FormScreen>
  )
}

/** Attend le sujet avant de monter le formulaire : le brouillon part des valeurs enregistrées. */
function TopicForm({ title, children }: { title: string; children: (topicId: string, data: WorkshopTopicScreen) => ReactNode }) {
  const t = useT()
  const topicId = useLocalSearchParams<{ id: string }>().id
  const data = useWorkshopTopicScreen(topicId).data
  if (data) return children(topicId, data)
  return (
    <FormScreen
      title={title}
      back={t('pending.topic')}
      onBack={back}
      footer={
        <Button full size="L" disabled>
          {t('settings.save')}
        </Button>
      }
    >
      <Skeleton shape="row" />
      <Skeleton shape="card" />
    </FormScreen>
  )
}

export function TopicNameScreen() {
  const t = useT()
  return <TopicForm title={t('workshop.name')}>{(topicId, data) => <NameForm topicId={topicId} data={data} />}</TopicForm>
}

/** Onglets Français / English : le français est obligatoire ; en anglais, l'aide rappelle le texte français. */
function NameForm({ topicId, data }: { topicId: string; data: WorkshopTopicScreen }) {
  const t = useT()
  const updateName = useUpdateTopicName()
  const rename = useWorkshopCommand({ error: 'workshop.nameError' })
  const [initial] = useState<Localized>(() => ({ fr: data.names.fr ?? '', en: data.names.en ?? '' }))
  const [language, setLanguage] = useState<Language>('fr')
  const form = useForm({ resolver: zodResolver(topicNamesSchema), mode: 'onChange', defaultValues: initial })
  const french = useWatch({ control: form.control, name: 'fr' })
  const submit = form.handleSubmit((next) => {
    // Une action par langue modifiée (l'anglais vide reste tel quel) ; le retour attend qu'elles soient acceptées.
    const changed = (['fr', 'en'] as const).filter((code) => next[code] !== '' && next[code] !== initial[code])
    if (changed.length === 0) return router.back()
    rename.leave(() => Promise.all(changed.map((code) => updateName.mutateAsync({ path: { topicId, language: code }, body: { name: next[code] } }))), back)
  })
  return (
    <FormScreen
      title={t('workshop.name')}
      back={t('pending.topic')}
      onBack={back}
      footer={
        <Button full size="L" loading={rename.pending} disabled={!form.formState.isValid} onPress={() => void submit()}>
          {t('settings.save')}
        </Button>
      }
      tabs={{
        label: t('settings.language'),
        value: language,
        onChange: setLanguage,
        pages: LANGUAGES.map(({ value, label }) => ({
          value,
          label,
          content: (
            <Controller
              control={form.control}
              name={value}
              render={({ field }) => (
                <Field
                  label={t(value === 'fr' ? 'workshop.nameFr' : 'workshop.nameEn')}
                  placeholder={t(value === 'fr' ? 'workshop.namePlaceholderFr' : 'workshop.namePlaceholderEn')}
                  hint={value === 'en' ? t('workshop.englishHint', { text: french.trim() || '—' }) : undefined}
                  error={french.trim() === '' ? t('workshop.nameMissing') : undefined}
                  value={field.value}
                  maxLength={MAX_NAME}
                  counter={t('mobile.authoring.counter', { count: field.value.length, max: MAX_NAME })}
                  onChangeText={field.onChange}
                />
              )}
            />
          ),
        })),
      }}
    />
  )
}

/** Description (2026-11-13) : une par langue comme le nom, facultative ; seules les langues modifiées partent. */
export function TopicDescriptionScreen() {
  const t = useT()
  return <TopicForm title={t('workshop.description')}>{(topicId, data) => <DescriptionForm topicId={topicId} data={data} />}</TopicForm>
}

function DescriptionForm({ topicId, data }: { topicId: string; data: WorkshopTopicScreen }) {
  const t = useT()
  const updateDescription = useUpdateTopicDescription()
  const clearDescription = useClearTopicDescription()
  const describe = useWorkshopCommand({ success: 'mobile.authoring.toast.descriptionSaved', error: 'mobile.authoring.toast.descriptionFailed' })
  const [initial] = useState<Localized>(() => ({ fr: data.descriptions.fr ?? '', en: data.descriptions.en ?? '' }))
  const [language, setLanguage] = useState<Language>('fr')
  const form = useForm({ resolver: zodResolver(topicDescriptionsSchema), mode: 'onChange', defaultValues: initial })
  const { isValid } = useFormState({ control: form.control })
  const [french, english] = useWatch({ control: form.control, name: ['fr', 'en'] })
  const changed = french.trim() !== initial.fr.trim() || english.trim() !== initial.en.trim()
  const submit = form.handleSubmit((values) => {
    const codes = (['fr', 'en'] as const).filter((code) => values[code].trim() !== initial[code].trim())
    // Une action par langue modifiée (vide : la description de la langue est effacée).
    describe.leave(
      () =>
        Promise.all(
          codes.map((code) =>
            values[code].trim() === ''
              ? clearDescription.mutateAsync({ path: { topicId, language: code } })
              : updateDescription.mutateAsync({ path: { topicId, language: code }, body: { description: values[code].trim() } }),
          ),
        ),
      back,
    )
  })
  return (
    <FormScreen
      title={t('workshop.description')}
      subtitle={t('workshop.descriptionSub')}
      back={t('pending.topic')}
      onBack={back}
      footer={
        <Button full size="L" loading={describe.pending} disabled={!changed || !isValid} onPress={() => void submit()}>
          {t('settings.save')}
        </Button>
      }
      tabs={{
        label: t('settings.language'),
        value: language,
        onChange: setLanguage,
        pages: LANGUAGES.map(({ value, label }) => ({
          value,
          label,
          content: (
            <Controller
              control={form.control}
              name={value}
              render={({ field }) => (
                <Field
                  label={t(value === 'fr' ? 'workshop.descriptionFr' : 'workshop.descriptionEn')}
                  placeholder={t(value === 'fr' ? 'workshop.descriptionPlaceholderFr' : 'workshop.descriptionPlaceholderEn')}
                  hint={value === 'en' ? t('mobile.authoring.descriptionEnHint') : undefined}
                  multiline
                  value={field.value}
                  maxLength={MAX_DESCRIPTION}
                  counter={t('mobile.authoring.counter', { count: field.value.length, max: MAX_DESCRIPTION })}
                  onChangeText={field.onChange}
                />
              )}
            />
          ),
        })),
      }}
    />
  )
}

/**
 * Titres par palier (`creation.md` § 4, Titres, 2026-11-13) : le créateur nomme librement chacun des 7 paliers, en
 * français et en anglais. Un champ vide garde le repli « Or · Sujet », affiché en indication. Un seul Enregistrer,
 * actif quand le brouillon change ; chaque palier montre son seuil d'XP (`tiers` de Mon sujet).
 */
export function TopicTitlesScreen() {
  const t = useT()
  return <TopicForm title={t('workshop.titles')}>{(topicId, data) => <TitlesForm topicId={topicId} data={data} />}</TopicForm>
}

function TitlesForm({ topicId, data }: { topicId: string; data: WorkshopTopicScreen }) {
  const t = useT()
  const updateTitles = useUpdateTopicTitles()
  const command = useWorkshopCommand({ success: 'workshop.titlesSaved', error: 'workshop.titlesError' })
  const [titles] = useState(() => data.titles)
  const [language, setLanguage] = useState<TitleLanguage>('fr')
  const form = useForm<TitlesDraft>({ resolver: zodResolver(topicTitlesSchema), mode: 'onChange', defaultValues: titlesDraft(titles) })
  const [french, english] = useWatch({ control: form.control, name: ['fr', 'en'] })
  const topicName = data.names.fr ?? ''
  // Une action par langue modifiée (vide : les titres de la langue sont retirés).
  const submit = form.handleSubmit((next) =>
    command.leave(
      () =>
        Promise.all(
          changedTitleLanguages(titles, next).map((code) =>
            updateTitles.mutateAsync({ path: { topicId, language: code }, body: { titles: tierTitlesOf(next, code) } }),
          ),
        ),
      back,
    ),
  )
  return (
    <FormScreen
      title={t('workshop.titles')}
      subtitle={topicName}
      back={t('pending.topic')}
      onBack={back}
      footer={
        <Button
          full
          size="L"
          loading={command.pending}
          disabled={!form.formState.isValid || changedTitleLanguages(titles, { fr: french, en: english }).length === 0}
          onPress={() => void submit()}
        >
          {t('settings.save')}
        </Button>
      }
      tabs={{
        label: t('settings.language'),
        value: language,
        onChange: setLanguage,
        header: (
          <Text variant="callout" color="muted">
            {t('workshop.titlesText', { topic: topicName })}
          </Text>
        ),
        pages: LANGUAGES.map(({ value, label }) => ({
          value,
          label,
          content: data.tiers.map(({ tier, xpThreshold }) => (
            <View key={tier} style={{ gap: tokens.space[3] }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] }}>
                <Badge variant="tier" tier={tier}>
                  {t(tierKey(tier))}
                </Badge>
                <Text variant="caption" color="muted">
                  {t('common.xp', { xp: formatNumber(xpThreshold) })}
                </Text>
              </View>
              <Controller
                control={form.control}
                name={`${value}.${tier}`}
                render={({ field }) => (
                  <Field
                    label={t(value === 'fr' ? 'workshop.titleLabelFr' : 'workshop.titleLabelEn', { tier: t(tierKey(tier)) })}
                    placeholder={value === 'en' ? titleLabel({ tier, topicName, custom: french[tier] }, 'fr') : t('workshop.tierTitle', { tier: t(tierKey(tier)), topic: topicName })}
                    value={field.value}
                    maxLength={TITLE_MAX_LENGTH}
                    counter={t('common.counter', { count: field.value.length, max: TITLE_MAX_LENGTH })}
                    onChangeText={field.onChange}
                  />
                )}
              />
            </View>
          )),
        })),
      }}
    />
  )
}

/** Rejeter une question : le motif est obligatoire et part au rédacteur. */
export function RejectQuestionScreen() {
  const t = useT()
  const { questionId } = useLocalSearchParams<{ id: string; questionId: string }>()
  const rejectQuestion = useRejectQuestion()
  const reject = useWorkshopCommand({ success: 'workshop.rejected', error: 'workshop.rejectError' })
  const form = useForm({ resolver: zodResolver(rejectQuestionSchema), mode: 'onChange', defaultValues: { reason: '' } })
  const submit = form.handleSubmit(({ reason }) => reject.leave(() => rejectQuestion.mutateAsync({ path: { questionId }, body: { reason } }), back))
  return (
    <FormScreen
      title={t('workshop.rejectTitle')}
      back={t('workshop.moderation')}
      onBack={back}
      footer={
        <Button full size="L" variant="tinted" tone="destructive" disabled={!form.formState.isValid} loading={reject.pending} onPress={() => void submit()}>
          {t('workshop.reject')}
        </Button>
      }
    >
      <Controller
        control={form.control}
        name="reason"
        render={({ field }) => (
          <Field
            label={t('workshop.rejectReason')}
            placeholder={t('workshop.rejectPlaceholder')}
            multiline
            value={field.value}
            maxLength={MAX_REJECT}
            counter={t('mobile.authoring.counter', { count: field.value.length, max: MAX_REJECT })}
            onChangeText={field.onChange}
          />
        )}
      />
    </FormScreen>
  )
}
