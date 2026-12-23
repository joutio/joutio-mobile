import { contentOfPages } from '@joutio/client/core'
import type { TopicItem } from '@joutio/client/topics'
import { useCreateTopic, type CreationQuotaItem, type useWorkshopScreen, type WorkshopTopicItem } from '@joutio/client/workshop'
import { useState } from 'react'
import { View } from 'react-native'
import {
  Button,
  DragToLoadMore,
  EmptyState,
  FeedFooter,
  ListGroup,
  PencilSimpleIcon,
  PlusIcon,
  SectionHeader,
  Skeleton,
  TabLoadMoreScrollView,
  tokens,
  TopicRow,
  WarningCircleIcon,
} from '@/design-system'
import { router } from '@/shared/navigation/router'
import { feedFooterProps, pagedQuery } from '@/shared/utils/paging'
import { useWorkshopCommand } from '../hooks/use-authoring'
import { FrozenNotice } from './frozen-notice'
import { CreateTopicSheet } from './topic-sheets'
import { t, useT } from '@/lib/i18n'

const topicSub = (item: WorkshopTopicItem, quota: CreationQuotaItem) =>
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
 * « Créer un sujet », puis brouillons et publiés, en pages. Les sujets qui attendent une action remontent dans « À
 * traiter » (`todo` de l'écran), avec une pastille ; comme les autres, ils s'ouvrent sur Mon sujet
 * (`(app)/workshop/[id]`, hors onglets : le retour ramène à l'Accueil). Les plafonds sont jugés par theme : un refus
 * ouvre la feuille Premium.
 */
export function MyTopicsList({ workshop, gutter }: { workshop: ReturnType<typeof useWorkshopScreen>; gutter: number }) {
  const t = useT()
  const createTopic = useCreateTopic()
  const create = useWorkshopCommand({ error: 'workshop.createError' })
  const [createOpen, setCreateOpen] = useState(false)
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
          description={t('home.errorText')}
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
        <EmptyState
          icon={PencilSimpleIcon}
          title={t('workshop.emptyTitle')}
          description={t('workshop.emptyText', { min: quota.minimumPlayableQuestions })}
          action={
            <Button full onPress={() => setCreateOpen(true)}>
              {t('workshop.create')}
            </Button>
          }
        />
      )
    const waiting = new Set(first.todo.map((item) => item.topic.topicId))
    const others = topics.filter((item) => !waiting.has(item.topic.topicId))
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
        <Button icon={PlusIcon} full onPress={() => setCreateOpen(true)}>
          {t('workshop.create')}
        </Button>
        {quota.frozen && <FrozenNotice quota={quota} />}
        {first.todo.length > 0 && (
          <View style={{ gap: tokens.space[3] }}>
            <SectionHeader title={t('workshop.todo')} />
            {rows(first.todo)}
          </View>
        )}
        {others.length > 0 && (
          <View style={{ gap: tokens.space[3] }}>
            {first.todo.length > 0 && <SectionHeader title={t('topics.scopeMine')} />}
            {rows(others)}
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
      <TabLoadMoreScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: tokens.space[5], paddingBottom: tokens.space[7] }}>
        <View style={{ paddingHorizontal: gutter }}>{content()}</View>
      </TabLoadMoreScrollView>
      <CreateTopicSheet
        open={createOpen}
        busy={create.pending}
        onClose={() => setCreateOpen(false)}
        onCreate={({ name, category }) =>
          create.run(() =>
            createTopic.mutateAsync({ body: { names: { fr: name }, description: null, category, bannerUrl: null } }).then(({ topicId }) => {
              setCreateOpen(false)
              openMyTopic({ topicId, name, category, bannerUrl: null })
            }),
          )
        }
      />
    </DragToLoadMore>
  )
}
