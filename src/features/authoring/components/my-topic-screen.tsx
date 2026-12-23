import {
  changedTitleLanguages,
  customizedTierCount,
  tierTitlesOf,
  useClearTopicBanner,
  useClearTopicDescription,
  useClearTopicPictogram,
  useDeleteTopic,
  usePublishTopic,
  useUnpublishTopic,
  useUpdateTopicBanner,
  useUpdateTopicCategory,
  useUpdateTopicDescription,
  useUpdateTopicName,
  useUpdateTopicPictogram,
  useUpdateTopicTitles,
  useWorkshopTopicScreen,
  type Localized,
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
import { TopicTitlesSheet } from './topic-titles-sheet'
import { useCreationQuota, useWorkshopCommand } from '../hooks/use-authoring'
import { FrozenNotice } from './frozen-notice'
import { DescriptionSheet, LocalizedFieldSheet, UniverseSheet, universeLabel } from './topic-sheets'
import { useRefreshActive } from '@/shared/hooks/use-refresh-active'
import { useLanguage, useT } from '@/lib/i18n'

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
 * Mon sujet (`creation.md` § 1, `WorkshopTopicScreen`) : page commune au brouillon et au publié, en `ParallaxScreen`
 * comme la Fiche sujet. Section Sujet (nom, description, univers, vignette, pictogramme, titres, chacun en feuille),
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
  const updateName = useUpdateTopicName()
  const updateDescription = useUpdateTopicDescription()
  const clearDescription = useClearTopicDescription()
  const updateCategory = useUpdateTopicCategory()
  const updateBanner = useUpdateTopicBanner()
  const clearBanner = useClearTopicBanner()
  const updatePictogram = useUpdateTopicPictogram()
  const clearPictogram = useClearTopicPictogram()
  const updateTitles = useUpdateTopicTitles()
  const publishTopic = usePublishTopic()
  const unpublishTopic = useUnpublishTopic()
  const deleteTopic = useDeleteTopic()
  const rename = useWorkshopCommand({ error: 'workshop.nameError' })
  const describe = useWorkshopCommand({ success: 'mobile.authoring.toast.descriptionSaved', error: 'mobile.authoring.toast.descriptionFailed' })
  const categorize = useWorkshopCommand({ error: 'workshop.categoryError' })
  const banner = useWorkshopCommand({ error: 'workshop.imageError' })
  const pictogram = useWorkshopCommand({ error: 'workshop.pictogramError' })
  const titlesCommand = useWorkshopCommand({ success: 'workshop.titlesSaved', error: 'workshop.titlesError' })
  const publish = useWorkshopCommand({ success: 'workshop.published', error: 'workshop.publishError', description: 'workshop.publishErrorText' })
  const unpublish = useWorkshopCommand({ error: 'workshop.draftError' })
  const remove = useWorkshopCommand({ success: 'workshop.deleted', error: 'workshop.deleteError' })
  const [sheet, setSheet] = useState<TopicSheet>()
  // Avancement de l'envoi d'image (0 à 100) ; `undefined` hors envoi.
  const [progress, setProgress] = useState<number | undefined>(undefined)
  const uploading = progress !== undefined
  const close = () => setSheet(undefined)
  const path = { topicId }

  const names: Localized = { fr: data?.names.fr ?? params.name ?? '', en: data?.names.en ?? '' }
  const name = (data?.names[language] || names.fr) ?? ''
  const descriptions: Localized = { fr: data?.descriptions.fr ?? '', en: data?.descriptions.en ?? '' }
  const description = data?.descriptions[language] || descriptions.fr
  const code: CategoryCode = toCategoryCode(data?.category ?? params.category)
  const imageUrl = data ? (data.bannerUrl ?? undefined) : params.image || undefined
  const pictogramUrl = data?.pictogramUrl ?? undefined
  const draft = (data?.status ?? 'DRAFT') === 'DRAFT'
  const can = (action: NonNullable<typeof data>['actions'][number]) => data?.actions.includes(action) === true
  const manager = data?.role === 'CREATOR' || data?.role === 'ADMIN'
  // Gel (`creation.md` § 3) : les lignes du sujet restent visibles mais ne s'ouvrent plus.
  const editable = can('EDIT')
  const playable = data?.playable ?? { count: 0, minimum: 0 }
  const ready = data !== undefined && playable.count >= playable.minimum

  const uploadThen = async (asset: Parameters<typeof uploadImage>[0], onUploaded: (url: string) => void, failure: () => void) => {
    setProgress(0)
    try {
      const media = await uploadImage(asset, setProgress)
      onUploaded(media.url)
    } catch {
      failure()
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
      () => toast.error(t('mobile.authoring.thumbnailUploadFailed'), { description: t('mobile.authoring.imageFormat') }),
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
      () => toast.error(t('mobile.authoring.pictogramUploadFailed'), { description: t('mobile.authoring.pictogramFormat') }),
    )
  }

  if (screen.isError)
    return (
      <Screen header={<MobileTopBar variant="inline" title={t('pending.topic')} back={t('topic.back')} onBack={() => router.back()} />}>
        <Text>{t('mobile.authoring.topicUnavailableText')}</Text>
        <Button onPress={() => void screen.refetch()}>{t('callback.retry')}</Button>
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
            {data?.role && data.role !== 'CREATOR' && <Pill tone="neutral">{data.role === 'ADMIN' ? t('workshop.roleAdmin') : t('workshop.roleWriter')}</Pill>}
          </View>
        }
        // Zone d'actions du sujet, selon le rôle : publier ou supprimer le brouillon, repasser le publié en brouillon.
        // Chaque action qui retire ou supprime passe par une confirmation.
        bottomBar={
          !manager ? undefined : draft ? (
            <View style={{ gap: tokens.space[1] }}>
              {/* Tant que le minimum manque, l'avancement remplace un bouton Publier inactif (2026-11-12). */}
              {ready ? (
                <Button full size="L" loading={publish.pending} onPress={() => publish.run(() => publishTopic.mutateAsync({ path }))}>
                  {t('workshop.publish')}
                </Button>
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
                          // Sortie d'écran dès l'appel : le sujet disparaît de Mes sujets à son signal.
                          onPress: () => {
                            remove.run(() => deleteTopic.mutateAsync({ path }))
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
                  onPress={editable ? () => setSheet('name') : undefined}
                />
                <ListRow
                  icon={TextAlignLeftIcon}
                  label={t('workshop.description')}
                  control={editable ? 'chevron' : 'none'}
                  disabled={!editable}
                  value={description ? t('settings.bannerEdit') : t('settings.bannerAdd')}
                  sub={description || t('mobile.authoring.descriptionSubShort')}
                  onPress={editable ? () => setSheet('description') : undefined}
                />
                <ListRow
                  icon={SquaresFourIcon}
                  label={t('topics.universes')}
                  control={editable ? 'chevron' : 'none'}
                  disabled={!editable}
                  value={universeLabel(code)}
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
                  onPress={editable ? () => setSheet('titles') : undefined}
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
        </View>
      </ParallaxScreen>

      <LocalizedFieldSheet
        open={sheet === 'name'}
        title={t('workshop.name')}
        label={t('workshop.name')}
        initial={names}
        placeholder={{ fr: t('workshop.namePlaceholder'), en: 'For example, Loire Valley castles' }}
        busy={rename.pending}
        onClose={close}
        onSave={(next) => {
          // Une action par langue modifiée (l'anglais vide reste tel quel) ; la feuille se ferme quand toutes sont acceptées.
          const changed = (['fr', 'en'] as const).filter((code) => next[code] !== '' && next[code] !== names[code])
          if (changed.length === 0) return close()
          rename.run(() => Promise.all(changed.map((code) => updateName.mutateAsync({ path: { topicId, language: code }, body: { name: next[code] } }))), close)
        }}
      />
      <DescriptionSheet
        open={sheet === 'description'}
        initial={descriptions}
        busy={describe.pending}
        onClose={close}
        onSave={(changes) => {
          if (changes.length === 0) return close()
          // Une action par langue modifiée (vide : la description de la langue est effacée).
          describe.run(
            () =>
              Promise.all(
                changes.map(({ language: code, description: text }) =>
                  text === null
                    ? clearDescription.mutateAsync({ path: { topicId, language: code } })
                    : updateDescription.mutateAsync({ path: { topicId, language: code }, body: { description: text } }),
                ),
              ),
            close,
          )
        }}
      />
      <UniverseSheet
        open={sheet === 'universe'}
        value={code}
        onClose={close}
        busy={categorize.pending}
        onChange={(next) => (next !== code ? categorize.run(() => updateCategory.mutateAsync({ path, body: { category: next } })) : undefined)}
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
      {data && (
        <TopicTitlesSheet
          open={sheet === 'titles'}
          topicName={name}
          titles={data.titles}
          tiers={data.tiers}
          busy={titlesCommand.pending}
          onClose={close}
          onSave={(next) =>
            // Une action par langue modifiée (vide : les titres de la langue sont retirés) ; la feuille se ferme quand
            // toutes sont acceptées.
            titlesCommand.run(
              () =>
                Promise.all(
                  changedTitleLanguages(data.titles, next).map((code) =>
                    updateTitles.mutateAsync({ path: { topicId, language: code }, body: { titles: tierTitlesOf(next, code) } }),
                  ),
                ),
              close,
            )
          }
        />
      )}
    </View>
  )
}
