import {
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
  FileDashedIcon,
  TrashIcon,
  Screen,
  showDialog,
  ListChecksIcon,
  ListGroup,
  ListRow,
  LockSimpleIcon,
  ParallaxScreen,
  Pill,
  SectionHeader,
  ShieldCheckIcon,
  Text,
  toCategoryCode,
  tokens,
  UsersThreeIcon,
  type CategoryCode,
  ProgressBar,
  Notice,
} from '@/design-system'
import { useCreationQuota, useWorkshopCommand } from '../hooks/use-authoring'
import { FrozenNotice } from './frozen-notice'
import { LeaveTopicButton } from './leave-topic-button'
import { StaffSection } from './staff-section'
import { TopicImageSheets } from './topic-image-sheets'
import { TopicRows } from './topic-rows'
import { OwnQuestions, WriterTeam } from './writer-sections'
import { UniverseSheet, universeLabel } from './topic-sheets'
import { useRefreshActive } from '@/shared/hooks/use-refresh-active'
import { useLanguage, useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'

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
  const close = () => setSheet(undefined)
  const path = { topicId }
  const name = data ? workshopTopicName(data.names, language, t) : (params.name ?? '')
  // Avant la lecture, l'univers passé par la liste ; un brouillon peut n'en avoir aucun.
  const passed = params.category ? toCategoryCode(params.category) : null
  const code: CategoryCode | null = data ? data.category : passed
  const imageUrl = data ? (data.bannerUrl ?? undefined) : params.image || undefined
  const pictogramUrl = data?.pictogramUrl ?? undefined
  const draft = (data?.status ?? 'DRAFT') === 'DRAFT'
  const can = (action: NonNullable<typeof data>['actions'][number]) => data?.actions.includes(action) === true
  const manager = can('MODERATE')
  const writer = data?.role === 'WRITER'
  // Gel (`creation.md` § 3) : les lignes du sujet restent visibles mais ne s'ouvrent plus.
  const editable = can('EDIT')
  const playable = data?.playable ?? { count: 0, minimum: 0 }
  const missing = data ? missingForPublication(data, t) : []
  const ready = data !== undefined && missing.length === 0
  // Nom et univers présents, seules les questions manquent : leur avancement le dit mieux qu'une phrase.
  const onlyQuestions = !data || (data.category !== null && Boolean(data.names.fr || data.names.en))

  // Un sujet supprimé se relit avant le départ de l'écran : ce qui est déjà lu reste affiché.
  if (screen.isError && !screen.data)
    return (
      <Screen title={t('pending.topic')} back={t('topic.back')} onBack={() => router.back()}>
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
        official={data?.official ?? false}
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
                <Button full size="L" loading={publish.pending} disabled={!can('PUBLISH')} onPress={() => publish.run(() => publishTopic.mutateAsync({ path }))}>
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
          {data?.closed && <Notice tone="error" icon={LockSimpleIcon} title={t('workshop.closedTitle')} message={t('workshop.closedText', { reason: data.closedReason || '—' })} />}
          {writer && (
            <Text variant="callout" color="muted">
              {t('workshop.writerHint')}
            </Text>
          )}
          {/* Nom, univers et vignette : réservés à ceux qui gèrent le sujet. */}
          {manager && (
            <View style={{ gap: tokens.space[3] }}>
              <SectionHeader title={t('pending.topic')} />
              <TopicRows
                editable={editable}
                onName={() => router.push({ pathname: `${base}/name`, params: { id: topicId } })}
                onDescription={() => router.push({ pathname: `${base}/description`, params: { id: topicId } })}
                onUniverse={() => setSheet('universe')}
                onImage={() => setSheet('image')}
                onPictogram={() => setSheet('pictogram')}
                onTitles={() => router.push({ pathname: `${base}/titles`, params: { id: topicId } })}
              />
            </View>
          )}
          <View style={{ gap: tokens.space[3] }}>
            <SectionHeader title={t('workshop.content')} />
            <ListGroup surface="surface">
              <ListRow
                icon={ListChecksIcon}
                label={t('topic.questions')}
                control="chevron"
                onPress={() => router.push({ pathname: `${base}/questions`, params: { id: topicId, name } })}
                last={!manager}
              />
              {/* Un rédacteur propose des questions : ni équipe ni modération. */}
              {manager && (
                <ListRow
                  icon={UsersThreeIcon}
                  label={t('workshop.team')}
                  control="chevron"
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
          {data && <StaffSection topicId={topicId} actions={data.actions} notices={data.openNotices} />}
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
      <TopicImageSheets
        open={sheet === 'universe' ? undefined : sheet}
        onClose={close}
        bannerUrl={imageUrl}
        pictogramUrl={pictogramUrl}
        bannerPending={banner.pending}
        pictogramPending={pictogram.pending}
        onBanner={(url) => banner.run(() => (url ? updateBanner.mutateAsync({ path, body: { url } }) : clearBanner.mutateAsync({ path })), close)}
        onPictogram={(url) => pictogram.run(() => (url ? updatePictogram.mutateAsync({ path, body: { url } }) : clearPictogram.mutateAsync({ path })), close)}
      />
    </View>
  )
}
