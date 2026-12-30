import { zodResolver } from '@hookform/resolvers/zod'
import type { Language } from '@joutio/client/core/types'
import { titleLabel } from '@joutio/client/topics'
import {
  changedTitleLanguages,
  closeTopicSchema,
  MAX_CLOSURE,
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
  useCloseTopic,
  useRejectQuestion,
  useUpdateTopicDescription,
  useUpdateTopicName,
  useNewTopic,
  useUpdateTopicTitles,
  useWorkshopScreen,
  useWorkshopTopicScreen,
  workshopTopicName,
  type Localized,
  type TitleLanguage,
  type TitlesDraft,
  type WorkshopTopicScreen,
} from '@joutio/client/workshop'
import { useLocalSearchParams } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { Controller, useForm, useFormState, useWatch } from 'react-hook-form'
import { View } from 'react-native'
import { Badge, Button, Field, FormScreen, Notice, Skeleton, Text, tokens } from '@/design-system'
import { formatNumber } from '@/features/topic/lib/format'
import { tierKey, useLanguage, useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { useSameNameTopic, useWorkshopCommand } from '../hooks/use-authoring'
import { LANGUAGES } from './topic-sheets'

/**
 * Formulaires de l'atelier, chacun son écran (`formulaires.md` § FormScreen) : jamais une feuille. Retour après succès ;
 * un refus de plafond ouvre la feuille Premium, comme partout dans l'atelier.
 */
const back = () => router.back()

/** Rien d'enregistré encore : chaque champ peut se vider. */
const UNSAVED: Localized = { fr: '', en: '' }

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
  return <TopicForm title={t('workshop.name')}>{(topicId, data) => <SavedName topicId={topicId} data={data} />}</TopicForm>
}

function SavedName({ topicId, data }: { topicId: string; data: WorkshopTopicScreen }) {
  const updateName = useUpdateTopicName()
  const rename = useWorkshopCommand({ error: 'workshop.nameError' })
  const [initial] = useState<Localized>(() => ({ fr: data.names.fr ?? '', en: data.names.en ?? '' }))
  const submit = (next: Localized) => {
    // Une action par langue modifiée (une langue vide reste telle quelle) ; le retour attend qu'elles soient acceptées.
    const changed = (['fr', 'en'] as const).filter((code) => next[code] !== '' && next[code] !== initial[code])
    if (changed.length === 0) return router.back()
    rename.leave(() => Promise.all(changed.map((code) => updateName.mutateAsync({ path: { topicId, language: code }, body: { name: next[code] } }))), back)
  }
  return <NameForm initial={initial} saved={initial} topicId={topicId} pending={rename.pending} onSubmit={submit} />
}

export function NewTopicNameScreen() {
  const [initial] = useState(() => useNewTopic.getState().names)
  const set = useNewTopic((state) => state.set)
  return (
    <NameForm
      initial={initial}
      saved={UNSAVED}
      topicId=""
      pending={false}
      onSubmit={(names) => {
        set({ names })
        back()
      }}
    />
  )
}

/** Onglets Français / English : un des deux noms au moins ; `saved` : ceux déjà enregistrés, qui se remplacent sans se retirer. */
function NameForm({ initial, saved, topicId, pending, onSubmit }: { initial: Localized; saved: Localized; topicId: string; pending: boolean; onSubmit: (names: Localized) => void }) {
  const t = useT()
  const [language, setLanguage] = useState<Language>('fr')
  const form = useForm({ resolver: zodResolver(topicNamesSchema(saved)), mode: 'onChange', defaultValues: initial })
  const [french, english] = useWatch({ control: form.control, name: ['fr', 'en'] })
  const sameName = useSameNameTopic(language === 'fr' ? french : english, topicId)
  const submit = form.handleSubmit(onSubmit)
  return (
    <FormScreen
      title={t('workshop.name')}
      back={t('pending.topic')}
      onBack={back}
      footer={
        <Button full size="L" loading={pending} disabled={!form.formState.isValid} onPress={() => void submit()}>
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
            <>
              <Controller
                control={form.control}
                name={value}
                render={({ field }) => (
                  <Field
                    label={t(value === 'fr' ? 'workshop.nameFr' : 'workshop.nameEn')}
                    placeholder={t(value === 'fr' ? 'workshop.namePlaceholderFr' : 'workshop.namePlaceholderEn')}
                    hint={value === 'en' ? t('workshop.englishHint', { text: french.trim() || '—' }) : undefined}
                    error={saved[value] !== '' && field.value.trim() === '' ? t('workshop.nameKept') : undefined}
                    value={field.value}
                    maxLength={MAX_NAME}
                    counter={t('mobile.authoring.counter', { count: field.value.length, max: MAX_NAME })}
                    onChangeText={field.onChange}
                  />
                )}
              />
              {sameName && value === language && (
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
            </>
          ),
        })),
      }}
    />
  )
}

/** Description (2026-11-13) : une par langue comme le nom, facultative. */
export function TopicDescriptionScreen() {
  const t = useT()
  return <TopicForm title={t('workshop.description')}>{(topicId, data) => <SavedDescription topicId={topicId} data={data} />}</TopicForm>
}

function SavedDescription({ topicId, data }: { topicId: string; data: WorkshopTopicScreen }) {
  const updateDescription = useUpdateTopicDescription()
  const clearDescription = useClearTopicDescription()
  const describe = useWorkshopCommand({ success: 'mobile.authoring.toast.descriptionSaved', error: 'mobile.authoring.toast.descriptionFailed' })
  const [initial] = useState<Localized>(() => ({ fr: data.descriptions.fr ?? '', en: data.descriptions.en ?? '' }))
  const submit = (values: Localized) => {
    // Seules les langues modifiées partent, une action chacune (vide : la description de la langue est effacée).
    const codes = (['fr', 'en'] as const).filter((code) => values[code].trim() !== initial[code].trim())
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
  }
  return <DescriptionForm initial={initial} pending={describe.pending} onSubmit={submit} />
}

export function NewTopicDescriptionScreen() {
  const [initial] = useState(() => useNewTopic.getState().descriptions)
  const set = useNewTopic((state) => state.set)
  return (
    <DescriptionForm
      initial={initial}
      pending={false}
      onSubmit={(descriptions) => {
        set({ descriptions })
        back()
      }}
    />
  )
}

function DescriptionForm({ initial, pending, onSubmit }: { initial: Localized; pending: boolean; onSubmit: (descriptions: Localized) => void }) {
  const t = useT()
  const [language, setLanguage] = useState<Language>('fr')
  const form = useForm({ resolver: zodResolver(topicDescriptionsSchema), mode: 'onChange', defaultValues: initial })
  const { isValid } = useFormState({ control: form.control })
  const [french, english] = useWatch({ control: form.control, name: ['fr', 'en'] })
  const changed = french.trim() !== initial.fr.trim() || english.trim() !== initial.en.trim()
  const submit = form.handleSubmit(onSubmit)
  return (
    <FormScreen
      title={t('workshop.description')}
      subtitle={t('workshop.descriptionSub')}
      back={t('pending.topic')}
      onBack={back}
      footer={
        <Button full size="L" loading={pending} disabled={!changed || !isValid} onPress={() => void submit()}>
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
  return <TopicForm title={t('workshop.titles')}>{(topicId, data) => <SavedTitles topicId={topicId} data={data} />}</TopicForm>
}

function SavedTitles({ topicId, data }: { topicId: string; data: WorkshopTopicScreen }) {
  const t = useT()
  const language = useLanguage()
  const updateTitles = useUpdateTopicTitles()
  const command = useWorkshopCommand({ success: 'workshop.titlesSaved', error: 'workshop.titlesError' })
  const [titles] = useState(() => data.titles)
  // Une action par langue modifiée (vide : les titres de la langue sont retirés).
  const submit = (next: TitlesDraft) =>
    command.leave(
      () =>
        Promise.all(
          changedTitleLanguages(titles, next).map((code) =>
            updateTitles.mutateAsync({ path: { topicId, language: code }, body: { titles: tierTitlesOf(next, code) } }),
          ),
        ),
      back,
    )
  return <TitlesForm titles={titles} tiers={data.tiers} topicName={workshopTopicName(data.names, language, t)} pending={command.pending} onSubmit={submit} />
}

export function NewTopicTitlesScreen() {
  const t = useT()
  const language = useLanguage()
  const [titles] = useState(() => useNewTopic.getState().titles)
  const names = useNewTopic((state) => state.names)
  const set = useNewTopic((state) => state.set)
  const tiers = useWorkshopScreen().data?.pages[0]?.tiers ?? []
  return (
    <TitlesForm
      titles={titles}
      tiers={tiers}
      topicName={workshopTopicName(names, language, t)}
      pending={false}
      onSubmit={(next) => {
        set({ titles: next })
        back()
      }}
    />
  )
}

function TitlesForm({
  titles,
  tiers,
  topicName,
  pending,
  onSubmit,
}: {
  titles: WorkshopTopicScreen['titles']
  tiers: WorkshopTopicScreen['tiers']
  topicName: string
  pending: boolean
  onSubmit: (titles: TitlesDraft) => void
}) {
  const t = useT()
  const [language, setLanguage] = useState<TitleLanguage>('fr')
  const form = useForm<TitlesDraft>({ resolver: zodResolver(topicTitlesSchema), mode: 'onChange', defaultValues: titlesDraft(titles) })
  const [french, english] = useWatch({ control: form.control, name: ['fr', 'en'] })
  const submit = form.handleSubmit(onSubmit)
  return (
    <FormScreen
      title={t('workshop.titles')}
      subtitle={topicName}
      back={t('pending.topic')}
      onBack={back}
      fieldToolbar
      footer={
        <Button
          full
          size="L"
          loading={pending}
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
          content: tiers.map(({ tier, xpThreshold }) => (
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

/** Fermer un sujet (staff) : le motif est obligatoire et lu par l'équipe. */
export function CloseTopicScreen() {
  const t = useT()
  return <TopicForm title={t('workshop.closeTopic')}>{(topicId, data) => <Closure topicId={topicId} data={data} />}</TopicForm>
}

function Closure({ topicId, data }: { topicId: string; data: WorkshopTopicScreen }) {
  const t = useT()
  const language = useLanguage()
  const closeTopic = useCloseTopic()
  const close = useWorkshopCommand({ success: 'workshop.closeDone', error: 'workshop.closeError' })
  const form = useForm({ resolver: zodResolver(closeTopicSchema), mode: 'onChange', defaultValues: { reason: '' } })
  const submit = form.handleSubmit(({ reason }) => close.leave(() => closeTopic.mutateAsync({ path: { topicId }, body: { reason } }), back))
  return (
    <FormScreen
      title={t('workshop.closeTopic')}
      subtitle={workshopTopicName(data.names, language, t)}
      back={t('pending.topic')}
      onBack={back}
      footer={
        <Button full size="L" variant="tinted" tone="destructive" disabled={!form.formState.isValid} loading={close.pending} onPress={() => void submit()}>
          {t('workshop.closeTopic')}
        </Button>
      }
    >
      <Text variant="callout" color="muted">
        {t('workshop.closeHint')}
      </Text>
      <Controller
        control={form.control}
        name="reason"
        render={({ field }) => (
          <Field
            label={t('workshop.closeReason')}
            placeholder={t('workshop.closePlaceholder')}
            multiline
            value={field.value}
            maxLength={MAX_CLOSURE}
            counter={t('mobile.authoring.counter', { count: field.value.length, max: MAX_CLOSURE })}
            onChangeText={field.onChange}
          />
        )}
      />
    </FormScreen>
  )
}
