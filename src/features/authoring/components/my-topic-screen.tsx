import {
  descriptionsDraft,
  topicDescription,
  questionStatus,
  workshopRole,
  customizedTierCount,
  MIN_QUESTIONS,
  playableCount,
  TITLE_LANGUAGES,
  type TitleLanguage,
} from '@joutio/client/authoring'
import { MASTERY_TIERS } from '@joutio/client/topics'
import { useLocalSearchParams } from 'expo-router'
import { router } from '@/shared/navigation/router'
import { useState } from 'react'
import { View } from 'react-native'
import {
  Button,
  CrownSimpleIcon,
  FileDashedIcon,
  TrashIcon,
  Screen,
  MobileTopBar,
  showDialog,
  ImageIcon,
  ImagePicker,
  ListChecksIcon,
  ListGroup,
  ListRow,
  MobileSheet,
  ParallaxScreen,
  PencilSimpleIcon,
  Pill,
  SectionHeader,
  ShieldCheckIcon,
  SquaresFourIcon,
  StickerIcon,
  TextAlignLeftIcon,
  Text,
  toCategoryCode,
  tokens,
  UsersThreeIcon,
  type CategoryCode,
  ProgressBar,
  Notice,
  toast,
} from '@/design-system'
import { pickImage, uploadImage } from '@/features/media/media-service'
import { topicName } from '@/shared/utils/topic-name'
import { TopicTitlesSheet } from './topic-titles-sheet'

import {
  useDeleteTopic,
  useDraftTopic,
  useTeam,
  useCreationLimits,
  useFrozen,
  useMyTopic,
  usePublishTopic,
  useTopicQuestions,
  useUpdateTopicCategory,
  useUpdateTopicDescription,
  useUpdateTopicImage,
  useUpdateTopicPictogram,
  useUpdateTopicTitles,
  useUpdateTopicName,
} from '../hooks/use-authoring'
import { FrozenNotice } from './frozen-notice'
import { DescriptionSheet, LocalizedFieldSheet, UniverseSheet, universeLabel } from './topic-sheets'
import { useRefreshActive } from '@/shared/hooks/use-refresh-active'
import { useT } from '@/lib/i18n'

/** Vignette d'un sujet : paysage, comme `TopicCard`. */
const THUMBNAIL_ASPECT: [number, number] = [16, 9]

type TopicSheet = 'name' | 'description' | 'universe' | 'image' | 'pictogram' | 'titles'

export interface MyTopicRouteParams {
  id: string
  name?: string
  category?: string
  image?: string
  [key: string]: string | undefined
}

/**
 * Mon sujet (`creation.md` § 1) : page commune au brouillon et au publié, en `ParallaxScreen` comme la Fiche sujet.
 * Section Sujet (nom, univers, vignette, chacun en feuille), section Contenu (questions, équipe, modération). Le
 * brouillon a l'avancement « n / 7 » puis « Publier » à 7 questions approuvées.
 */
export function MyTopicScreen() {
  const t = useT()
  const base = '/workshop/[id]' as const
  const params = useLocalSearchParams<MyTopicRouteParams>()
  const topicId = params.id
  const workshop = useMyTopic(topicId)
  const { topic, permissions, titles, closedReason, isError, refetch } = workshop
  const draftTopic = useDraftTopic(topicId)
  const deleteTopic = useDeleteTopic(topicId)
  const role = workshopRole(permissions)
  const manager = permissions?.canManage === true
  const team = useTeam(topicId)
  const questions = useTopicQuestions(topicId)
  const pageRefresh = useRefreshActive(workshop, team, questions)
  const { premium, limits, askPremium } = useCreationLimits()
  const { frozen, published, locks } = useFrozen()
  const names = useUpdateTopicName(topicId)
  const category = useUpdateTopicCategory(topicId)
  const description = useUpdateTopicDescription(topicId)
  const image = useUpdateTopicImage(topicId)
  const pictogram = useUpdateTopicPictogram(topicId)
  const updateTitles = useUpdateTopicTitles(topicId)
  const publish = usePublishTopic(topicId)
  const [sheet, setSheet] = useState<TopicSheet>()
  // Avancement de l'envoi d'image (0 à 100) ; `undefined` hors envoi.
  const [progress, setProgress] = useState<number | undefined>(undefined)
  const uploading = progress !== undefined
  const close = () => setSheet(undefined)

  const name = topic ? topicName(topic.names) : (params.name ?? '')
  const englishName = topic?.names.en ?? ''
  const code: CategoryCode = toCategoryCode(topic?.category ?? params.category)
  const imageUrl = topic ? (topic.imageUrl ?? undefined) : params.image || undefined
  const pictogramUrl = topic?.pictogramUrl ?? undefined
  const draft = (topic?.status ?? 'DRAFT') === 'DRAFT'
  const list = questions.data ?? []
  // Questions jouables (approuvées dans une même langue) : c'est ce que la publication exige.
  const approved = questions.data ? playableCount(list) : (topic?.questionsCount ?? 0)
  const pending = list.filter((question) => questionStatus(question) === 'pending').length
  const reported = list.filter((question) => question.openReportCount > 0).length
  const ready = approved >= MIN_QUESTIONS
  const locked = locks(topic, role)

  const pickThumbnail = async () => {
    const asset = await pickImage(THUMBNAIL_ASPECT)
    if (!asset) return
    setProgress(0)
    try {
      const media = await uploadImage(asset, setProgress)
      image.mutate(media.url, { onSuccess: close })
    } catch {
      toast.error(t('mobile.authoring.thumbnailUploadFailed'), { description: t('mobile.authoring.imageFormat') })
    } finally {
      setProgress(undefined)
    }
  }

  // Pictogramme : PNG carré seulement (transparence conservée) ; les SVG sont réservés au seed.
  const pickPictogram = async () => {
    const asset = await pickImage([1, 1], { crop: false })
    if (!asset) return
    if (asset.mimeType && asset.mimeType !== 'image/png') {
      toast.error(t('mobile.authoring.pictogramPng'), { description: t('mobile.authoring.pictogramSquare') })
      return
    }
    setProgress(0)
    try {
      const media = await uploadImage(asset, setProgress)
      pictogram.mutate(media.url, { onSuccess: close })
    } catch {
      toast.error(t('mobile.authoring.pictogramUploadFailed'), { description: t('mobile.authoring.pictogramFormat') })
    } finally {
      setProgress(undefined)
    }
  }

  const onPublish = () => {
    if (role === 'creator' && !premium && published >= limits.publishedTopics) return askPremium(frozen ? 'frozen' : 'topics')
    publish.mutate()
  }

  if (isError)
    return (
      <Screen header={<MobileTopBar variant="inline" title={t('pending.topic')} back={t('topic.back')} onBack={() => router.back()} />}>
        <Text>{t('mobile.authoring.topicUnavailableText')}</Text>
        <Button onPress={() => void refetch()}>{t('callback.retry')}</Button>
      </Screen>
    )
  return (
    <View style={{ flex: 1 }}>
      <ParallaxScreen
        onRefresh={pageRefresh.refresh}
        barTitleStart
        image={imageUrl}
        title={name}
        eyebrow={<Pill category={code}>{universeLabel(code)}</Pill>}
        onBack={() => router.back()}
        intro={
          <View style={{ flexDirection: 'row', gap: tokens.space[2] }}>
            <Pill tone={draft ? 'neutral' : 'correct'}>{draft ? t('workshop.draft') : t('workshop.publishedStatus')}</Pill>
            {permissions && role !== 'creator' && <Pill tone="neutral">{role === 'admin' ? t('workshop.roleAdmin') : t('workshop.roleWriter')}</Pill>}
          </View>
        }
        // Zone d'actions du sujet, selon le rôle : publier ou supprimer le brouillon, repasser le publié en brouillon.
        // Chaque action qui retire ou supprime passe par une confirmation.
        bottomBar={
          !manager ? undefined : draft ? (
            <View style={{ gap: tokens.space[1] }}>
              {/* Tant que le minimum manque, l'avancement remplace un bouton Publier inactif (2026-11-12). */}
              {ready ? (
                <Button full size="L" loading={publish.isPending} onPress={onPublish}>
                  {t('workshop.publish')}
                </Button>
              ) : (
                <ProgressBar
                  style={{ paddingVertical: tokens.space[2] }}
                  label={t('workshop.minimum', { count: approved, min: MIN_QUESTIONS })}
                  value={Math.min(100, (approved * 100) / MIN_QUESTIONS)}
                />
              )}
              {role === 'creator' && (
                <Button
                  full
                  variant="plain"
                  tone="destructive"
                  icon={TrashIcon}
                  loading={deleteTopic.isPending}
                  onPress={() =>
                    showDialog({
                      title: t('workshop.deleteTitle', { name }),
                      message: list.length > 1 ? t('workshop.deleteTextMany', { count: list.length }) : t('workshop.deleteTextOne'),
                      tone: 'danger',
                      icon: TrashIcon,
                      actions: [
                        {
                          label: t('workshop.delete'),
                          tone: 'destructive',
                          onPress: () => {
                            deleteTopic.mutate()
                            router.back()
                          },
                        },
                        { label: t('topic.cancel'), variant: 'plain' },
                      ],
                    })
                  }
                >
                  {t('workshop.deleteDraft')}
                </Button>
              )}
            </View>
          ) : (
            <Button
              full
              size="L"
              icon={FileDashedIcon}
              loading={draftTopic.isPending}
              variant="gray"
              tone="neutral"
              onPress={() =>
                showDialog({
                  title: t('workshop.unpublishTitle'),
                  message: t('workshop.unpublishText'),
                  icon: FileDashedIcon,
                  actions: [
                    { label: t('workshop.unpublish'), onPress: () => draftTopic.mutate() },
                    { label: t('topic.cancel'), variant: 'plain' },
                  ],
                })
              }
            >
              {t('workshop.unpublish')}
            </Button>
          )
        }
      >
        <View style={{ gap: tokens.space[6], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }}>
          {locked && <FrozenNotice published={published} limit={limits.publishedTopics} />}
          {closedReason !== null && (
            <Notice tone="error" title={t('workshop.closedTitle')} message={t('workshop.closedText', { reason: closedReason || '—' })} />
          )}
          {/* Nom, univers et vignette : réservés à ceux qui gèrent le sujet. */}
          {manager && (
            <View style={{ gap: tokens.space[3] }}>
              <SectionHeader title={t('pending.topic')} />
              <ListGroup surface="surface">
                <ListRow
                  icon={PencilSimpleIcon}
                  label={t('workshop.name')}
                  control={locked ? 'none' : 'chevron'}
                  disabled={locked}
                  value={name}
                  sub={englishName ? t('mobile.authoring.englishName', { name: englishName }) : t('workshop.englishOptional')}
                  onPress={permissions?.canManage && !locked ? () => setSheet('name') : undefined}
                />
                <ListRow
                  icon={TextAlignLeftIcon}
                  label={t('workshop.description')}
                  control={locked ? 'none' : 'chevron'}
                  disabled={locked}
                  value={topic && topicDescription(topic) ? t('settings.bannerEdit') : t('settings.bannerAdd')}
                  sub={(topic && topicDescription(topic)) ?? t('mobile.authoring.descriptionSubShort')}
                  onPress={permissions?.canManage && !locked ? () => setSheet('description') : undefined}
                />
                <ListRow
                  icon={SquaresFourIcon}
                  label={t('topics.universes')}
                  control={locked ? 'none' : 'chevron'}
                  disabled={locked}
                  value={universeLabel(code)}
                  onPress={permissions?.canManage && !locked ? () => setSheet('universe') : undefined}
                />
                <ListRow
                  icon={ImageIcon}
                  label={t('workshop.thumbnail')}
                  control={locked ? 'none' : 'chevron'}
                  disabled={locked}
                  value={imageUrl ? t('settings.bannerEdit') : t('settings.bannerAdd')}
                  onPress={permissions?.canManage && !locked ? () => setSheet('image') : undefined}
                />
                <ListRow
                  icon={StickerIcon}
                  label={t('workshop.pictogram')}
                  control={locked ? 'none' : 'chevron'}
                  disabled={locked}
                  value={pictogramUrl ? t('settings.bannerEdit') : t('settings.bannerAdd')}
                  onPress={permissions?.canManage && !locked ? () => setSheet('pictogram') : undefined}
                />
                <ListRow
                  icon={CrownSimpleIcon}
                  label={t('workshop.titles')}
                  control={locked ? 'none' : 'chevron'}
                  disabled={locked}
                  value={t('mobile.authoring.counter', { count: customizedTierCount(titles), max: MASTERY_TIERS.length })}
                  sub={t('workshop.titlesSub')}
                  onPress={permissions?.canManage && !locked ? () => setSheet('titles') : undefined}
                  last
                />
              </ListGroup>
            </View>
          )}
          <View style={{ gap: tokens.space[3] }}>
            <SectionHeader title={t('workshop.content')} />
            <ListGroup surface="surface">
              <ListRow
                icon={ListChecksIcon}
                label={t('topic.questions')}
                control="chevron"
                value={draft ? t('mobile.authoring.counter', { count: approved, max: MIN_QUESTIONS }) : String(list.length || approved)}
                onPress={() => router.push({ pathname: `${base}/questions`, params: { id: topicId, name } })}
                last={!manager}
              />
              {/* Un rédacteur propose des questions : ni équipe ni modération. */}
              {manager && (
                <ListRow
                  icon={UsersThreeIcon}
                  label={t('workshop.team')}
                  control="chevron"
                  value={String(team.data?.length ?? 1)}
                  onPress={() => router.push({ pathname: `${base}/team`, params: { id: topicId, name } })}
                />
              )}
              {manager && (
                <ListRow
                  icon={ShieldCheckIcon}
                  label={t('workshop.moderation')}
                  control="chevron"
                  badge={pending + reported}
                  onPress={() => router.push({ pathname: `${base}/moderation`, params: { id: topicId, name } })}
                  last
                />
              )}
            </ListGroup>
          </View>
        </View>
      </ParallaxScreen>

      <LocalizedFieldSheet
        open={sheet === 'name'}
        title={t('workshop.name')}
        label={t('workshop.name')}
        initial={{ fr: name, en: englishName }}
        placeholder={{ fr: t('workshop.namePlaceholder'), en: 'For example, Loire Valley castles' }}
        busy={names.isPending}
        onClose={close}
        onSave={({ fr, en }) => {
          const changes: { language: TitleLanguage; name: string }[] = []
          if (fr !== name) changes.push({ language: 'fr', name: fr })
          if (en && en !== englishName) changes.push({ language: 'en', name: en })
          if (changes.length === 0) return close()
          // Une commande par langue modifiée ; la feuille se ferme quand la dernière est acceptée.
          changes.forEach((change, index) => names.mutate(change, index === changes.length - 1 ? { onSuccess: close } : undefined))
        }}
      />
      <DescriptionSheet
        open={sheet === 'description'}
        initial={topic ? descriptionsDraft(topic) : { fr: '', en: '' }}
        busy={description.isPending}
        onClose={close}
        onSave={(changes) => {
          if (changes.length === 0) return close()
          // Une commande par langue modifiée ; la feuille se ferme quand la dernière est acceptée.
          changes.forEach((change, index) => description.mutate(change, index === changes.length - 1 ? { onSuccess: close } : undefined))
        }}
      />
      <UniverseSheet
        open={sheet === 'universe'}
        value={code}
        onClose={close}
        busy={category.isPending}
        onChange={(next) => (next !== code ? category.mutate(next) : undefined)}
      />
      <MobileSheet open={sheet === 'image'} onClose={close} title={t('workshop.thumbnail')} subtitle={t('workshop.optional')}>
        <ImagePicker
          image={imageUrl}
          hint={uploading ? t('media.uploadingPercent', { percent: progress }) : t('settings.bannerHint')}
          progress={progress}
          busy={image.isPending}
          onPick={() => void pickThumbnail()}
          onRemove={() => image.mutate(null, { onSuccess: close })}
        />
      </MobileSheet>
      <MobileSheet open={sheet === 'pictogram'} onClose={close} title={t('workshop.pictogram')} subtitle={t('workshop.pictogramSub')}>
        <ImagePicker
          image={pictogramUrl}
          hint={uploading ? t('media.uploadingPercent', { percent: progress }) : t('workshop.pictogramHint')}
          progress={progress}
          busy={pictogram.isPending}
          onPick={() => void pickPictogram()}
          onRemove={() => pictogram.mutate(null, { onSuccess: close })}
        />
      </MobileSheet>
      <TopicTitlesSheet
        open={sheet === 'titles'}
        topicName={name}
        titles={titles}
        busy={updateTitles.isPending}
        onClose={close}
        onSave={(next) => {
          // Une commande par langue modifiée (vide : les titres de la langue sont retirés) ; la feuille se ferme quand la
          // dernière est acceptée.
          const changes = TITLE_LANGUAGES.filter((language) => JSON.stringify(next?.[language] ?? {}) !== JSON.stringify(titles?.[language] ?? {})).map(
            (language) => ({ language, titles: next?.[language] ?? {} }),
          )
          if (changes.length === 0) return close()
          changes.forEach((change, index) => updateTitles.mutate(change, index === changes.length - 1 ? { onSuccess: close } : undefined))
        }}
      />
    </View>
  )
}
