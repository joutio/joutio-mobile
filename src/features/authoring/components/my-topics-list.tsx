import { contentOfPages } from '@joutio/client/core'
import type { TopicItem } from '@joutio/client/topics'
import { type CreationQuotaItem, type useWorkshopScreen, type WorkshopTopicItem } from '@joutio/client/workshop'
import { View } from 'react-native'
import {
  Button,
  DragToLoadMore,
  EmptyState,
  FeedFooter,
  useFloatingClearance,
  ListGroup,
  PencilSimpleIcon,
  SectionHeader,
  Skeleton,
  TabLoadMoreScrollView,
  tokens,
  TopicRow,
  WarningCircleIcon,
} from '@/design-system'
import { router } from '@/shared/navigation/router'
import { feedFooterProps, pagedQuery } from '@/shared/utils/paging'
import { FrozenNotice } from './frozen-notice'
import { t, useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'

/** Un sujet rédigé dit d'abord qui l'a créé : ce n'est pas celui du lecteur. */
const topicSub = (item: WorkshopTopicItem, quota: CreationQuotaItem) =>
  item.role === 'WRITER' && item.creatorPseudonym
    ? `${t('workshop.byCreator', { name: item.creatorPseudonym })} · ${progressSub(item, quota)}`
    : progressSub(item, quota)

const progressSub = (item: WorkshopTopicItem, quota: CreationQuotaItem) =>
  item.status === 'DRAFT'
    ? t('workshop.draftSub', { count: item.questions, min: quota.minimumPlayableQuestions })
    : t(item.questions > 1 ? 'workshop.publishedSubMany' : 'workshop.publishedSubOne', { count: item.questions })

/** Ouvre « Mon sujet » tout de suite : nom, univers et vignette passent par la navigation. */
export function openMyTopic(topic: Pick<TopicItem, 'topicId' | 'name' | 'category' | 'bannerUrl'>) {
  router.push({
    pathname: '/workshop/[id]',
    params: { id: topic.topicId, name: topic.name, category: topic.category, image: topic.bannerUrl ?? '' },
  })
}

/**
 * Mes sujets (`creation.md` § 1), onglet **Création** de l'Accueil (2026-11-13, remplace l'entrée par Réglages) :
 * brouillons et publiés, en pages. Les sujets qui attendent une action remontent dans « À
 * traiter » (`todo` de l'écran), avec une pastille, puis viennent les sujets gérés (créateur ou administrateur) et ceux
 * du rédacteur ; tous ils s'ouvrent sur Mon sujet
 * (`(app)/workshop/[id]`, hors onglets : le retour ramène à l'Accueil). Les plafonds sont jugés par theme : un refus
 * ouvre la feuille Premium.
 */
export function MyTopicsList({ workshop, gutter }: { workshop: ReturnType<typeof useWorkshopScreen>; gutter: number }) {
  const t = useT()
  const floatingClearance = useFloatingClearance()
  const first = workshop.data?.pages[0]
  const topics = contentOfPages(workshop.data?.pages, (page) => page.topics)

  const content = () => {
    if (workshop.isPending)
      return (
        <View style={{ gap: tokens.space[3] }}>
          <Skeleton shape="row" />
          <Skeleton shape="row" />
        </View>
      )
    if (!first)
      return (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('profile.topicsError')}
          description={errorText(workshop.error)}
          action={
            <Button style={{ alignSelf: 'center' }} loading={workshop.isRefetching} onPress={() => void workshop.refetch()}>
              {t('callback.retry')}
            </Button>
          }
        />
      )
    const { quota } = first
    if (topics.length === 0 && first.todo.length === 0)
      return (
        <EmptyState icon={PencilSimpleIcon} title={t('workshop.emptyTitle')} description={t('workshop.emptyText', { min: quota.minimumPlayableQuestions })} />
      )
    const waiting = new Set(first.todo.map((item) => item.topic.topicId))
    const others = topics.filter((item) => !waiting.has(item.topic.topicId))
    // Le serveur sert d'abord les sujets gérés : une page suivante ne remonte pas dans la première section.
    const managed = others.filter((item) => item.role !== 'WRITER')
    const written = others.filter((item) => item.role === 'WRITER')
    const rows = (items: WorkshopTopicItem[]) => (
      <ListGroup surface="surface">
        {items.map((item, index) => (
          <TopicRow
            key={item.topic.topicId}
            official={item.topic.official}
            title={item.topic.name}
            category={item.topic.category}
            pictogram={item.topic.pictogramUrl ?? undefined}
            image={item.topic.bannerUrl ?? undefined}
            sub={topicSub(item, quota)}
            badge={item.todo}
            onPress={() => openMyTopic(item.topic)}
            last={index === items.length - 1}
          />
        ))}
      </ListGroup>
    )
    return (
      <View style={{ gap: tokens.space[6] }}>
        {quota.frozen && <FrozenNotice quota={quota} />}
        {first.todo.length > 0 && (
          <View style={{ gap: tokens.space[3] }}>
            <SectionHeader title={t('workshop.todo')} />
            {rows(first.todo)}
          </View>
        )}
        {managed.length > 0 && (
          <View style={{ gap: tokens.space[3] }}>
            <SectionHeader title={t('workshop.managedTopics')} />
            {rows(managed)}
          </View>
        )}
        {written.length > 0 && (
          <View style={{ gap: tokens.space[3] }}>
            <SectionHeader title={t('workshop.writtenTopics')} />
            {rows(written)}
          </View>
        )}
        <FeedFooter {...feedFooterProps(pagedQuery(workshop))} endLabel={t('profile.topicsEnd')} />
      </View>
    )
  }

  return (
    <DragToLoadMore
      enabled={workshop.hasNextPage && !workshop.isFetchNextPageError}
      loading={workshop.isFetchingNextPage}
      onLoadMore={() => workshop.fetchNextPage()}
    >
      <TabLoadMoreScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingTop: tokens.space[5], paddingBottom: floatingClearance }}>
        <View style={{ flexGrow: 1, paddingHorizontal: gutter }}>{content()}</View>
      </TabLoadMoreScrollView>
    </DragToLoadMore>
  )
}
