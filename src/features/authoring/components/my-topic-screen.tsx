import {
  customizedTierCount,
  missingForPublication,
  useClearTopicBanner,
  useClearTopicPictogram,
  useDeleteTopic,
  usePublishTopic,
  useUnpublishTopic,
  useUpdateTopicBanner,
  useUpdateTopicCategory,
  useUpdateTopicPictogram,
  useWorkshopTopicScreen,
  workshopTopicName,
} from '@joutio/client/workshop'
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
import { useCreationQuota, useWorkshopCommand } from '../hooks/use-authoring'
import { FrozenNotice } from './frozen-notice'
import { LeaveTopicButton } from './leave-topic-button'
import { OwnQuestions, WriterTeam } from './writer-sections'
import { UniverseSheet, universeLabel } from './topic-sheets'
import { useRefreshActive } from '@/shared/hooks/use-refresh-active'
import { useLanguage, useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'
import { toastError } from '@/lib/errors'

/** Vignette d'un sujet : paysage, comme `TopicCard`. */
const THUMBNAIL_ASPECT: [number, number] = [16, 9]

type TopicSheet = 'universe' | 'image' | 'pictogram'

export interface MyTopicRouteParams {
  id: string
  name?: string
  category?: string
  image?: string
  [key: string]: string | undefined
}

/**
 * Mon sujet (`creation.md` § 1, `WorkshopTopicScreen`) : page commune au brouillon et au publié, en `ParallaxScreen`
 * comme la Fiche sujet. Section Sujet (nom, description et titres sur leur écran ; univers, vignette et pictogramme en feuille),
 * section Contenu (questions, équipe, modération). Le brouillon a l'avancement « n / 7 » puis « Publier ». Chaque
 * bouton suit les `actions` que theme accorde au lecteur.
 */
export function MyTopicScreen() {
  const t = useT()
  const language = useLanguage()
  const base = '/workshop/[id]' as const
  const params = useLocalSearchParams<MyTopicRouteParams>()
  const topicId = params.id
  const screen = useWorkshopTopicScreen(topicId)
  const data = screen.data
  const pageRefresh = useRefreshActive(screen)
  const quota = useCreationQuota()
  const updateCategory = useUpdateTopicCategory()
  const updateBanner = useUpdateTopicBanner()
  const clearBanner = useClearTopicBanner()
  const updatePictogram = useUpdateTopicPictogram()
  const clearPictogram = useClearTopicPictogram()
  const publishTopic = usePublishTopic()
  const unpublishTopic = useUnpublishTopic()
  const deleteTopic = useDeleteTopic()
  const categorize = useWorkshopCommand({ error: 'workshop.categoryError' })
  const banner = useWorkshopCommand({ error: 'workshop.imageError' })
  const pictogram = useWorkshopCommand({ error: 'workshop.pictogramError' })
  const publish = useWorkshopCommand({ success: 'workshop.published', error: 'workshop.publishError' })
  const unpublish = useWorkshopCommand({ error: 'workshop.draftError' })
  const remove = useWorkshopCommand({ success: 'workshop.deleted', error: 'workshop.deleteError' })
  const [sheet, setSheet] = useState<TopicSheet>()
  // Avancement de l'envoi d'image (0 à 100) ; `undefined` hors envoi.
  const [progress, setProgress] = useState<number | undefined>(undefined)
  const uploading = progress !== undefined
  const close = () => setSheet(undefined)
  const path = { topicId }

  const names = { fr: data?.names.fr ?? params.name ?? '', en: data?.names.en ?? '' }
  const name = data ? workshopTopicName(data.names, language, t) : (params.name ?? '')
  const description = data?.descriptions[language] || (data?.descriptions.fr ?? '')
  // Avant la lecture, l'univers passé par la liste ; un brouillon peut n'en avoir aucun.
  const passed = params.category ? toCategoryCode(params.category) : null
  const code: CategoryCode | null = data ? data.category : passed
  const imageUrl = data ? (data.bannerUrl ?? undefined) : params.image || undefined
  const pictogramUrl = data?.pictogramUrl ?? undefined
  const draft = (data?.status ?? 'DRAFT') === 'DRAFT'
  const can = (action: NonNullable<typeof data>['actions'][number]) => data?.actions.includes(action) === true
  const manager = data?.role === 'CREATOR' || data?.role === 'ADMIN'
  const writer = data?.role === 'WRITER'
  // Gel (`creation.md` § 3) : les lignes du sujet restent visibles mais ne s'ouvrent plus.
  const editable = can('EDIT')
  const playable = data?.playable ?? { count: 0, minimum: 0 }
  const missing = data ? missingForPublication(data, t) : []
  const ready = data !== undefined && missing.length === 0
  // Nom et univers présents, seules les questions manquent : leur avancement le dit mieux qu'une phrase.
  const onlyQuestions = !data || (data.category !== null && Boolean(data.names.fr || data.names.en))

  const uploadThen = async (asset: Parameters<typeof uploadImage>[0], onUploaded: (url: string) => void, failure: (error: unknown) => void) => {
    setProgress(0)
    try {
      const media = await uploadImage(asset, setProgress)
      onUploaded(media.url)
    } catch (error) {
      failure(error)
    } finally {
      setProgress(undefined)
    }
  }

  const pickThumbnail = async () => {
    const asset = await pickImage(THUMBNAIL_ASPECT)
    if (!asset) return
    await uploadThen(
      asset,
      (url) => banner.run(() => updateBanner.mutateAsync({ path, body: { url } }), close),
      (error) => toastError(error, t('mobile.authoring.thumbnailUploadFailed')),
    )
  }

  // Pictogramme : PNG carré seulement (transparence conservée) ; les SVG sont réservés au seed.
  const pickPictogram = async () => {
    const asset = await pickImage([1, 1], { crop: false })
    if (!asset) return
    if (asset.mimeType && asset.mimeType !== 'image/png') {
      toast.error(t('mobile.authoring.pictogramPng'), { description: t('mobile.authoring.pictogramSquare') })
      return
    }
    await uploadThen(
      asset,
      (url) => pictogram.run(() => updatePictogram.mutateAsync({ path, body: { url } }), close),
      (error) => toastError(error, t('mobile.authoring.pictogramUploadFailed')),
    )
  }

  // Un sujet supprimé se relit avant le départ de l'écran : ce qui est déjà lu reste affiché.
  if (screen.isError && !screen.data)
    return (
      <Screen largeTitle={{ title: t('pending.topic'), back: t('topic.back'), onBack: () => router.back() }}>
        <Text>{errorText(screen.error)}</Text>
        <Button onPress={() => void screen.refetch()}>{t('callback.retry')}</Button>
      </Screen>
    )
  return (
    <View style={{ flex: 1 }}>
      <ParallaxScreen
        onRefresh={pageRefresh.refresh}
        image={imageUrl}
        title={name}
        eyebrow={code ? <Pill category={code}>{universeLabel(code)}</Pill> : undefined}
        onBack={() => router.back()}
        intro={
          <View style={{ flexDirection: 'row', gap: tokens.space[2] }}>
            <Pill tone={draft ? 'neutral' : 'correct'}>{draft ? t('workshop.draft') : t('workshop.publishedStatus')}</Pill>
            {data?.role && data.role !== 'CREATOR' && <Pill tone="neutral">{data.role === 'ADMIN' ? t('workshop.roleAdmin') : t('workshop.roleWriter')}</Pill>}
          </View>
        }
        // Zone d'actions du sujet, selon le rôle : publier ou supprimer le brouillon, repasser le publié en brouillon,
        // quitter le sujet (rédacteur).
        // Chaque action qui retire ou supprime passe par une confirmation.
        bottomBar={
          // Un rédacteur n'a qu'une action sur le sujet : le quitter.
          writer && can('LEAVE') ? (
            <LeaveTopicButton topicId={topicId} name={name} />
          ) : !manager ? undefined : draft ? (
            <View style={{ gap: tokens.space[1] }}>
              {/* Tant qu'il manque quelque chose, ce qui manque remplace un bouton Publier inactif. */}
              {ready ? (
                <Button full size="L" loading={publish.pending} onPress={() => publish.run(() => publishTopic.mutateAsync({ path }))}>
                  {t('workshop.publish')}
                </Button>
              ) : !onlyQuestions ? (
                <Text variant="caption" color="muted" style={{ paddingVertical: tokens.space[2], textAlign: 'center' }}>
                  {t('workshop.missing', { items: missing.join(', ') })}
                </Text>
              ) : (
                <ProgressBar
                  style={{ paddingVertical: tokens.space[2] }}
                  label={t('workshop.minimum', { count: playable.count, min: playable.minimum })}
                  value={playable.minimum > 0 ? Math.min(100, (playable.count * 100) / playable.minimum) : 0}
                />
              )}
              {can('DELETE') && (
                <Button
                  full
                  variant="plain"
                  tone="destructive"
                  icon={TrashIcon}
                  loading={remove.pending}
                  onPress={() =>
                    showDialog({
                      title: t('workshop.deleteTitle', { name }),
                      message:
                        (data?.questions.count ?? 0) > 1 ? t('workshop.deleteTextMany', { count: data?.questions.count ?? 0 }) : t('workshop.deleteTextOne'),
                      tone: 'danger',
                      icon: TrashIcon,
                      actions: [
                        {
                          label: t('workshop.delete'),
                          tone: 'destructive',
                          // Le dialog attend la réponse, puis l'écran se ferme.
                          onPress: () => remove.leave(() => deleteTopic.mutateAsync({ path }), router.back),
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
          ) : !can('UNPUBLISH') ? undefined : (
            <Button
              full
              size="L"
              icon={FileDashedIcon}
              loading={unpublish.pending}
              variant="gray"
              tone="neutral"
              onPress={() =>
                showDialog({
                  title: t('workshop.unpublishTitle'),
                  message: t('workshop.unpublishText'),
                  icon: FileDashedIcon,
                  actions: [
                    { label: t('workshop.unpublish'), onPress: () => unpublish.run(() => unpublishTopic.mutateAsync({ path })) },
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
          {data?.frozen && quota && <FrozenNotice quota={quota} />}
          {data?.closed && <Notice tone="error" title={t('workshop.closedTitle')} message={t('workshop.closedText', { reason: data.closedReason || '—' })} />}
          {writer && (
            <Text variant="callout" color="muted">
              {t('workshop.writerHint')}
            </Text>
          )}
          {/* Nom, univers et vignette : réservés à ceux qui gèrent le sujet. */}
          {manager && (
            <View style={{ gap: tokens.space[3] }}>
              <SectionHeader title={t('pending.topic')} />
              <ListGroup surface="surface">
                <ListRow
                  icon={PencilSimpleIcon}
                  label={t('workshop.name')}
                  control={editable ? 'chevron' : 'none'}
                  disabled={!editable}
                  value={name}
                  sub={names.en ? t('mobile.authoring.englishName', { name: names.en }) : t('workshop.englishOptional')}
                  onPress={editable ? () => router.push({ pathname: `${base}/name`, params: { id: topicId } }) : undefined}
                />
                <ListRow
                  icon={TextAlignLeftIcon}
                  label={t('workshop.description')}
                  control={editable ? 'chevron' : 'none'}
                  disabled={!editable}
                  value={description ? t('settings.bannerEdit') : t('settings.bannerAdd')}
                  sub={description || t('mobile.authoring.descriptionSubShort')}
                  onPress={editable ? () => router.push({ pathname: `${base}/description`, params: { id: topicId } }) : undefined}
                />
                <ListRow
                  icon={SquaresFourIcon}
                  label={t('topics.universes')}
                  control={editable ? 'chevron' : 'none'}
                  disabled={!editable}
                  value={code ? universeLabel(code) : t('workshop.universeEmpty')}
                  onPress={editable ? () => setSheet('universe') : undefined}
                />
                <ListRow
                  icon={ImageIcon}
                  label={t('workshop.thumbnail')}
                  control={editable ? 'chevron' : 'none'}
                  disabled={!editable}
                  value={imageUrl ? t('settings.bannerEdit') : t('settings.bannerAdd')}
                  onPress={editable ? () => setSheet('image') : undefined}
                />
                <ListRow
                  icon={StickerIcon}
                  label={t('workshop.pictogram')}
                  control={editable ? 'chevron' : 'none'}
                  disabled={!editable}
                  value={pictogramUrl ? t('settings.bannerEdit') : t('settings.bannerAdd')}
                  onPress={editable ? () => setSheet('pictogram') : undefined}
                />
                <ListRow
                  icon={CrownSimpleIcon}
                  label={t('workshop.titles')}
                  control={editable ? 'chevron' : 'none'}
                  disabled={!editable}
                  value={t('mobile.authoring.counter', { count: data ? customizedTierCount(data.titles) : 0, max: data?.tiers.length ?? 0 })}
                  sub={t('workshop.titlesSub')}
                  onPress={editable ? () => router.push({ pathname: `${base}/titles`, params: { id: topicId } }) : undefined}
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
                value={draft ? t('mobile.authoring.counter', { count: playable.count, max: playable.minimum }) : String(data?.questions.count ?? 0)}
                onPress={() => router.push({ pathname: `${base}/questions`, params: { id: topicId, name } })}
                last={!manager}
              />
              {/* Un rédacteur propose des questions : ni équipe ni modération. */}
              {manager && (
                <ListRow
                  icon={UsersThreeIcon}
                  label={t('workshop.team')}
                  control="chevron"
                  value={String(data?.members.length ?? 1)}
                  onPress={() => router.push({ pathname: `${base}/team`, params: { id: topicId, name } })}
                />
              )}
              {manager && (
                <ListRow
                  icon={ShieldCheckIcon}
                  label={t('workshop.moderation')}
                  control="chevron"
                  badge={data?.moderationTodo ?? 0}
                  onPress={() => router.push({ pathname: `${base}/moderation`, params: { id: topicId, name } })}
                  last
                />
              )}
            </ListGroup>
          </View>
          {writer && data.ownQuestions && <OwnQuestions topicId={topicId} name={name} own={data.ownQuestions} />}
          {writer && <WriterTeam members={data.members} />}
          {!writer && can('LEAVE') && <LeaveTopicButton topicId={topicId} name={name} />}
        </View>
      </ParallaxScreen>

      <UniverseSheet
        open={sheet === 'universe'}
        value={code}
        onClose={close}
        busy={categorize.pending}
        onChange={(next) => (next !== code ? categorize.confirm(() => updateCategory.mutateAsync({ path, body: { category: next } })) : undefined)}
      />
      <MobileSheet open={sheet === 'image'} onClose={close} title={t('workshop.thumbnail')} subtitle={t('workshop.optional')}>
        <ImagePicker
          image={imageUrl}
          hint={uploading ? t('media.uploadingPercent', { percent: progress }) : t('settings.bannerHint')}
          progress={progress}
          busy={banner.pending}
          onPick={() => void pickThumbnail()}
          onRemove={() => banner.run(() => clearBanner.mutateAsync({ path }), close)}
        />
      </MobileSheet>
      <MobileSheet open={sheet === 'pictogram'} onClose={close} title={t('workshop.pictogram')} subtitle={t('workshop.pictogramSub')}>
        <ImagePicker
          image={pictogramUrl}
          hint={uploading ? t('media.uploadingPercent', { percent: progress }) : t('workshop.pictogramHint')}
          progress={progress}
          busy={pictogram.pending}
          onPick={() => void pickPictogram()}
          onRemove={() => pictogram.run(() => clearPictogram.mutateAsync({ path }), close)}
        />
      </MobileSheet>
    </View>
  )
}
