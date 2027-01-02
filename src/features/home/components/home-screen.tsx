import { NotificationButton } from '@/features/notifications/components/notification-button'
import { useScrollToTop } from 'expo-router'
import { router } from '@/shared/navigation/router'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { ScrollView, View, type ScrollViewInstance } from 'react-native'
import {
  Button,
  Chip,
  CompassIcon,
  EmptyState,
  FeedFooter,
  FireIcon,
  BarButton,
  Logo,
  MagnifyingGlassIcon,
  Pill,
  PremiumBadge,
  Rail,
  Badge,
  Screen,
  SectionHeader,
  Skeleton,
  DragToLoadMore,
  ListGroupCell,
  TabFlashList,
  TabLoadMoreScrollView,
  TabsScrollView,
  TopicCard,
  TopicRow,
  TopTen,
  TOP_TEN_CARD_WIDTH,
  tokens,
  useHorizontalGesture,
  WarningCircleIcon,
  type CollapsibleTabsRef,
} from '@/design-system'
import { contentOfPages } from '@joutio/client/core'
import { useFollowedTopicsScreen, useHomeScreen, useShellScreen } from '@joutio/client/home'
import type { TopicCategory, TopicItem } from '@joutio/client/topics'
import { useWorkshopScreen } from '@joutio/client/workshop'
import { CreateTopicButton, MyTopicsList } from '@/features/authoring'
import { useIsGuest } from '@/features/auth'
import { openTopic } from '@/features/topic'
import { categoryKey, tierKey, useT } from '@/lib/i18n'
import { feedFooterProps, pagedQuery } from '@/shared/utils/paging'
import { tierOf } from '@/shared/utils/tier'
import { errorText } from '@/lib/errors'

const LANDSCAPE_WIDTH = 240
const GUTTER = tokens.space[5]

const TABS = [
  { value: 'for-you', label: 'home.forYou' },
  { value: 'followed', label: 'home.followed' },
  { value: 'creation', label: 'home.creation' },
] as const

type Tab = (typeof TABS)[number]['value']

const imageOf = (topic: TopicItem) => topic.bannerUrl ?? undefined

/** Rail de cartes paysage, sans « Tout voir » (2026-11-13 : la sélection est courte, le catalogue est dans Sujets). */
function TopicRail({ title, topics }: { title: string; topics: TopicItem[] }) {
  return (
    <View style={{ gap: tokens.space[4] }}>
      <SectionHeader title={title} style={{ paddingHorizontal: GUTTER }} />
      <Rail itemWidth={LANDSCAPE_WIDTH} label={title}>
        {topics.map((topic) => (
          <TopicCard
            key={topic.topicId}
            official={topic.official}
            title={topic.name}
            category={topic.category}
            image={imageOf(topic)}
            onPress={() => openTopic('home', topic)}
          />
        ))}
      </Rail>
    </View>
  )
}

function ForYou({ trending, fresh }: { trending: TopicItem[]; fresh: TopicItem[] }) {
  const t = useT()
  const seeAll = () => router.navigate('/topics')
  return (
    <>
      {trending.length > 0 && (
        <TopTen
          topics={trending.map((topic) => ({
            id: topic.topicId,
            title: topic.name,
            official: topic.official,
            category: topic.category,
            image: imageOf(topic),
          }))}
          onSelect={(item) => {
            const topic = trending.find((candidate) => candidate.topicId === item.id)
            if (topic) openTopic('home', topic)
          }}
          onSeeAll={seeAll}
        />
      )}
      {fresh.length > 0 && <TopicRail title={t('home.newTopics')} topics={fresh} />}
    </>
  )
}

/**
 * Sujets suivis (`FollowedTopicsScreen`) : puces des univers représentés, à sélection multiple (« Tous » par défaut),
 * pages servies dans l'ordre alphabétique. Liste virtualisée : seules les lignes visibles sont montées. La page
 * suivante arrive par traction en bas de l'onglet (`DragToLoadMore`) ou par le bouton.
 */
function FollowedPage({
  list,
  selected,
  onSelect,
}: {
  list: ReturnType<typeof useFollowedTopicsScreen>
  selected: TopicCategory[]
  onSelect: (next: TopicCategory[]) => void
}) {
  const t = useT()
  // Les puces d'univers sont un rail horizontal : elles possèdent le geste comme le Top 10.
  const gesture = useHorizontalGesture()
  const first = list.data?.pages[0]
  const universes = (first?.universes ?? []).map((universe) => universe.category)
  // Une référence par lecture : `extraData` fait rendre de nouveau les lignes visibles quand la liste change.
  const topics = useMemo(() => contentOfPages(list.data?.pages, (page) => page.topics), [list.data])
  const toggle = (category: TopicCategory) => onSelect(selected.includes(category) ? selected.filter((item) => item !== category) : [...selected, category])

  const header = (
    <View style={{ gap: tokens.space[4], paddingBottom: tokens.space[4] }}>
      <ScrollView
        horizontal
        nestedScrollEnabled
        scrollsToTop={false}
        showsHorizontalScrollIndicator={false}
        onTouchStart={gesture?.claim}
        onTouchEnd={gesture?.release}
        onTouchCancel={gesture?.release}
        onScrollBeginDrag={gesture?.claim}
        onScrollEndDrag={gesture?.release}
        onMomentumScrollEnd={gesture?.release}
        contentContainerStyle={{ paddingHorizontal: GUTTER, gap: tokens.space[3] }}
      >
        <Chip selected={selected.length === 0} onPress={() => onSelect([])}>
          {t('home.all')}
        </Chip>
        {universes.map((category) => (
          <Chip key={category} selected={selected.includes(category)} onPress={() => toggle(category)}>
            {t(categoryKey(category))}
          </Chip>
        ))}
      </ScrollView>
      {list.isPending && (
        <View style={{ marginHorizontal: GUTTER, gap: tokens.space[3] }}>
          <Skeleton shape="row" />
          <Skeleton shape="row" />
          <Skeleton shape="row" />
        </View>
      )}
    </View>
  )

  return (
    <DragToLoadMore enabled={Boolean(list.hasNextPage) && !list.isFetchNextPageError} loading={list.isFetchingNextPage} onLoadMore={() => list.fetchNextPage()}>
      <TabFlashList
        data={list.isPending ? [] : topics}
        extraData={topics}
        keyExtractor={(topic) => topic.topicId}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: tokens.space[5], paddingBottom: tokens.space[7] }}
        ListHeaderComponent={header}
        renderItem={({ item, index }) => (
          <ListGroupCell surface="surface" first={index === 0} last={index === topics.length - 1} style={{ marginHorizontal: GUTTER }}>
            <TopicRow
              official={item.official}
              title={item.name}
              category={item.category}
              pictogram={item.pictogramUrl ?? undefined}
              image={imageOf(item)}
              onPress={() => openTopic('home', item)}
              last={index === topics.length - 1}
            />
          </ListGroupCell>
        )}
        ListFooterComponent={
          list.isPending ? null : (
            <FeedFooter
              style={{ marginTop: tokens.space[4], marginHorizontal: GUTTER }}
              {...feedFooterProps(pagedQuery(list, (page) => page.topics))}
              endLabel={t('home.followedEnd')}
            />
          )
        }
      />
    </DragToLoadMore>
  )
}

const SKELETON_SECTIONS = [
  { width: TOP_TEN_CARD_WIDTH, height: 229 },
  { width: LANDSCAPE_WIDTH, height: undefined },
] as const

function Loading() {
  const t = useT()
  return (
    <View accessible accessibilityLabel={t('home.loading')} style={{ gap: tokens.space[6] }}>
      {SKELETON_SECTIONS.map(({ width, height }, section) => (
        <View key={section} style={{ gap: tokens.space[4], paddingHorizontal: GUTTER }}>
          <Skeleton width={160} />
          <View style={{ flexDirection: 'row', gap: tokens.space[4], overflow: 'hidden' }}>
            <Skeleton shape="card" width={width} style={height ? { height } : undefined} />
            <Skeleton shape="card" width={width} style={height ? { height } : undefined} />
          </View>
        </View>
      ))}
    </View>
  )
}

type Followed = { list: ReturnType<typeof useFollowedTopicsScreen>; selected: TopicCategory[]; onSelect: (next: TopicCategory[]) => void }

/** Contenu d'un onglet. */
function TabPage({
  tab,
  home,
  followed,
  workshop,
}: {
  tab: Tab
  home: ReturnType<typeof useHomeScreen>
  followed: Followed
  workshop: ReturnType<typeof useWorkshopScreen>
}) {
  if (tab === 'creation') return <MyTopicsList workshop={workshop} gutter={GUTTER} />
  if (tab === 'followed') return <FollowedTab {...followed} />
  return (
    <StatePage>
      <ForYouContent home={home} />
    </StatePage>
  )
}

/** Une page d'onglet sans liste : chargement, erreur ou vide, puis le contenu. */
function StatePage({ children }: { children: ReactNode }) {
  return (
    <TabLoadMoreScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ flexGrow: 1, gap: tokens.space[7], paddingTop: tokens.space[5], paddingBottom: tokens.space[7] }}
    >
      {children}
    </TabLoadMoreScrollView>
  )
}

/** Échec de lecture d'un onglet : il remplace la vue, jamais au-dessus d'anciennes sections. */
function ErrorState({ error, retrying, onRetry }: { error: unknown; retrying: boolean; onRetry: () => void }) {
  const t = useT()
  return (
    <EmptyState
      icon={WarningCircleIcon}
      title={t('home.errorTitle')}
      description={errorText(error)}
      action={
        <Button loading={retrying} onPress={onRetry}>
          {t('callback.retry')}
        </Button>
      }
    />
  )
}

function ExploreState({ title, description }: { title: string; description: string }) {
  const t = useT()
  return (
    <EmptyState
      icon={CompassIcon}
      title={title}
      description={description}
      action={
        <Button onPress={() => router.navigate('/topics')}>
          {t('home.explore')}
        </Button>
      }
    />
  )
}

/** Top 10 des tendances et nouveaux sujets (`HomeScreen`) : l'onglet Pour toi, ou tout l'Accueil d'un invité. */
function ForYouContent({ home }: { home: ReturnType<typeof useHomeScreen> }) {
  const t = useT()
  const data = home.data
  if (home.isError) return <ErrorState error={home.error} retrying={home.isRefetching} onRetry={() => void home.refetch()} />
  if (!data) return <Loading />
  if (data.trending.length === 0 && data.fresh.length === 0) return <ExploreState title={t('home.emptyTitle')} description={t('home.emptyText')} />
  return <ForYou trending={data.trending} fresh={data.fresh} />
}

/** Onglet Suivis : la liste des sujets suivis, ou l'invitation à explorer sans aucun suivi. */
function FollowedTab({ list, selected, onSelect }: Followed) {
  const t = useT()
  const first = list.data?.pages[0]
  if (list.isError && !list.isFetchNextPageError)
    return <StatePage>{<ErrorState error={list.error} retrying={list.isRefetching} onRetry={() => void list.refetch()} />}</StatePage>
  if (first?.total === 0) return <StatePage>{<ExploreState title={t('home.followedEmptyTitle')} description={t('home.followedEmptyText')} />}</StatePage>
  return <FollowedPage list={list} selected={selected} onSelect={onSelect} />
}

const openSearch = () => router.push('/home/search')

/** Accueil (`design/specs/screens/accueil.md`), celui du joueur ou celui d'un invité. */
export function HomeScreen() {
  return useIsGuest() ? <GuestHome /> : <PlayerHome />
}

/** L'Accueil d'un invité : les sujets seuls, sans rang, ni onglets, ni cloche. */
function GuestHome() {
  const t = useT()
  const home = useHomeScreen()
  const scrollRef = useRef<ScrollViewInstance>(null)
  useScrollToTop(scrollRef)
  return (
    <Screen
      title={t('guest.hello')}
      brand={<Logo variant="lockup" size={28} />}
      actions={<BarButton icon={MagnifyingGlassIcon} label={t('search.label')} onPress={openSearch} />}
      scrollRef={scrollRef}
      onRefresh={() => home.refetch()}
      contentStyle={{ flexGrow: 1, gap: tokens.space[7], paddingHorizontal: 0, paddingTop: tokens.space[5], paddingBottom: tokens.space[7] }}
    >
      <ForYouContent home={home} />
    </Screen>
  )
}

/**
 * L'Accueil d'un joueur : le bonjour est le grand titre (`MorphingHeader`), rang et série se
 * replient, onglets « Pour toi » / « Suivis » collés dessous et balayables (`TabsScrollView`). Toucher Accueil dans la
 * bottom nav remonte en haut.
 */
function PlayerHome() {
  const t = useT()
  const home = useHomeScreen()
  const moderation = useShellScreen().data?.moderationBadge
  const [selected, setSelected] = useState<TopicCategory[]>([])
  const followedList = useFollowedTopicsScreen({ categories: selected })
  // Onglet Création : Mes sujets (`creation.md` § 1), entrée unique depuis le 2026-11-13.
  const workshop = useWorkshopScreen()
  const tabsRef = useRef<CollapsibleTabsRef>(null)
  useScrollToTop(tabsRef)

  const pseudonym = home.data?.pseudonym ?? ''
  // Elo `null` avant le premier duel classé : ni rang ni badge.
  const rating = home.data?.rating ?? null
  const tier = rating !== null ? tierOf(rating) : undefined
  const streak = home.data?.streak ?? 0
  const greeting = pseudonym ? t('home.hello', { name: pseudonym }) : t('home.helloAnonymous')
  const premium = home.data?.premium ?? false

  return (
    // Le bonjour est le grand titre ; le logo occupe la barre jusqu'à ce qu'il y monte.
    <Screen
      scroll={false}
      title={greeting}
      badge={premium ? <PremiumBadge size={26} /> : undefined}
      brand={<Logo variant="lockup" size={28} />}
      actions={
        <>
          <BarButton icon={MagnifyingGlassIcon} label={t('search.label')} onPress={openSearch} />
          <NotificationButton />
        </>
      }
    >
      <TabsScrollView
        tabsRef={tabsRef}
        label={t('home.tabs')}
        initialValue="for-you"
        floating={(tab) => tab === 'creation' && workshop.data?.pages[0] && <CreateTopicButton quota={workshop.data.pages[0].quota} />}
        // Tiré vers le bas : les écrans de l'Accueil se relisent (en-tête et rails, sujets suivis, mes sujets).
        onRefresh={() => Promise.all([home.refetch(), followedList.refetch(), workshop.refetch()])}
        intro={
          <View style={{ paddingHorizontal: GUTTER, paddingTop: tokens.space[2], paddingBottom: tokens.space[3] }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: tokens.space[3] }}>
              {tier && rating !== null && (
                <Badge variant="tier" tier={tier}>
                  {t('common.dotPair', { a: t(tierKey(tier)), b: rating })}
                </Badge>
              )}
              {/* Série de jours actifs en cours (`HomeScreen.streak`). */}
              {streak > 0 && <Pill icon={FireIcon}>{t(streak > 1 ? 'home.streakMany' : 'home.streakOne', { count: streak })}</Pill>}
            </View>
          </View>
        }
        pages={TABS.map((page) => ({
          ...page,
          label: t(page.label),
          badge: page.value === 'creation' ? moderation : undefined,
          content: <TabPage tab={page.value} home={home} followed={{ list: followedList, selected, onSelect: setSelected }} workshop={workshop} />,
        }))}
      />
    </Screen>
  )
}
