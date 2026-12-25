import { NotificationButton } from '@/features/notifications/components/notification-button'
import { useScrollToTop } from 'expo-router'
import { router } from '@/shared/navigation/router'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { ScrollView, View } from 'react-native'
import Animated, { interpolate, useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated'
import {
  Button,
  Chip,
  CompassIcon,
  EmptyState,
  FeedFooter,
  FireIcon,
  FloatingButton,
  IconButton,
  Logo,
  GearSixIcon,
  MagnifyingGlassIcon,
  PlusIcon,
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
  Text,
  TopicCard,
  TopicRow,
  TopTen,
  TOP_TEN_CARD_WIDTH,
  tokens,
  useHorizontalGesture,
  WarningCircleIcon,
  compactBarProgress,
  useReducedMotion,
  type CollapsibleTabsRef,
  TOP_BAR_HEIGHT,
} from '@/design-system'
import { contentOfPages } from '@joutio/client/core'
import { useFollowedTopicsScreen, useHomeScreen, useShellScreen } from '@joutio/client/home'
import type { TopicCategory, TopicItem } from '@joutio/client/topics'
import { useWorkshopScreen } from '@joutio/client/workshop'
import { MyTopicsList } from '@/features/authoring'
import { openTopic } from '@/features/topic'
import { categoryKey, t, tierKey, useT } from '@/lib/i18n'
import { feedFooterProps, pagedQuery } from '@/shared/utils/paging'
import { tierOf } from '@/shared/utils/tier'

const LANDSCAPE_WIDTH = 240
const GUTTER = tokens.space[5]

const TABS = [
  { value: 'for-you', label: 'home.forYou' },
  { value: 'followed', label: 'home.followed' },
  { value: 'creation', label: 'home.creation' },
] as const

type Tab = (typeof TABS)[number]['value']

const imageOf = (topic: TopicItem) => topic.bannerUrl ?? undefined
const remainingFollowed = (count: number) => t(count > 1 ? 'home.remainingMany' : 'home.remainingOne', { count })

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
  // Sujets des univers choisis : le compteur « N autres sujets ».
  const total = first?.topics.totalElements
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
              {...feedFooterProps(pagedQuery(list))}
              endLabel={t('home.followedEnd')}
              remainingLabel={list.hasNextPage && total !== undefined ? remainingFollowed(Math.max(0, total - topics.length)) : undefined}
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
  return <ForYouTab home={home} />
}

/** Une page d'onglet sans liste : chargement, erreur ou vide, puis le contenu. */
function StatePage({ children }: { children: ReactNode }) {
  return (
    <TabLoadMoreScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ gap: tokens.space[7], paddingTop: tokens.space[5], paddingBottom: tokens.space[7] }}
    >
      {children}
    </TabLoadMoreScrollView>
  )
}

/** Échec de lecture d'un onglet : il remplace la vue, jamais au-dessus d'anciennes sections. */
function ErrorState({ retrying, onRetry }: { retrying: boolean; onRetry: () => void }) {
  const t = useT()
  return (
    <EmptyState
      icon={WarningCircleIcon}
      title={t('home.errorTitle')}
      description={t('home.errorText')}
      action={
        <Button style={{ alignSelf: 'center' }} loading={retrying} onPress={onRetry}>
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
        <Button style={{ alignSelf: 'center' }} onPress={() => router.navigate('/topics')}>
          {t('home.explore')}
        </Button>
      }
    />
  )
}

/** Onglet Pour toi : Top 10 des tendances et nouveaux sujets (`HomeScreen`). */
function ForYouTab({ home }: { home: ReturnType<typeof useHomeScreen> }) {
  const t = useT()
  const data = home.data
  if (home.isError) return <StatePage>{<ErrorState retrying={home.isRefetching} onRetry={() => void home.refetch()} />}</StatePage>
  if (!data) return <StatePage>{<Loading />}</StatePage>
  if (data.trending.length === 0 && data.fresh.length === 0)
    return <StatePage>{<ExploreState title={t('home.emptyTitle')} description={t('home.emptyText')} />}</StatePage>
  return (
    <StatePage>
      <ForYou trending={data.trending} fresh={data.fresh} />
    </StatePage>
  )
}

/** Onglet Suivis : la liste des sujets suivis, ou l'invitation à explorer sans aucun suivi. */
function FollowedTab({ list, selected, onSelect }: Followed) {
  const t = useT()
  const first = list.data?.pages[0]
  if (list.isError && !list.isFetchNextPageError)
    return <StatePage>{<ErrorState retrying={list.isRefetching} onRetry={() => void list.refetch()} />}</StatePage>
  if (first?.total === 0) return <StatePage>{<ExploreState title={t('home.followedEmptyTitle')} description={t('home.followedEmptyText')} />}</StatePage>
  return <FollowedPage list={list} selected={selected} onSelect={onSelect} />
}

/** Montée du logo et du bonjour dans la barre pendant le passage, en points. */
const BAR_SHIFT = 10

/**
 * Accueil (`design/specs/screens/accueil.md`) : barre fixe (logo, recherche, cloche), bonjour + rang + série qui se
 * replient, onglets « Pour toi » / « Suivis » collés dessous et balayables (`TabsScrollView`), comme un profil Twitter.
 * Pendant que le grand bonjour passe sous la barre, le logo monte en s'effaçant et « Bonjour X » monte à sa place,
 * au rythme du défilement (courbe `compactBarProgress`, mesurée). Toucher Accueil dans la bottom nav remonte en haut.
 */
export function HomeScreen() {
  const t = useT()
  const home = useHomeScreen()
  const moderation = useShellScreen().data?.moderationBadge
  const [selected, setSelected] = useState<TopicCategory[]>([])
  const followedList = useFollowedTopicsScreen({ categories: selected })
  // Onglet Création : Mes sujets (`creation.md` § 1), entrée unique depuis le 2026-11-13.
  const workshop = useWorkshopScreen()
  const tabsRef = useRef<CollapsibleTabsRef>(null)
  useScrollToTop(tabsRef)

  const [stuck, setStuck] = useState(false)
  const reduced = useReducedMotion()

  // Passage du grand bonjour sous la barre : début = son haut dans l'en-tête, durée = sa hauteur. Mesurés.
  const scroll = useSharedValue(0)
  const titleStart = useSharedValue<number>(tokens.space[4])
  const titleLength = useSharedValue(32)
  const progress = useDerivedValue(() => compactBarProgress(scroll.value, titleStart.value, titleLength.value))
  const logoStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.6], [1, 0], 'clamp'),
    transform: [{ translateY: reduced ? 0 : -BAR_SHIFT * progress.value }],
  }))
  const barGreetingStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.3, 1], [0, 1], 'clamp'),
    transform: [{ translateY: reduced ? 0 : BAR_SHIFT * (1 - progress.value) }],
  }))

  const pseudonym = home.data?.pseudonym ?? ''
  // Elo `null` avant le premier duel classé : ni rang ni badge.
  const rating = home.data?.rating ?? null
  const tier = rating !== null ? tierOf(rating) : undefined
  const streak = home.data?.streak ?? 0
  const greeting = pseudonym ? t('home.hello', { name: pseudonym }) : t('home.helloAnonymous')
  const premium = home.data?.premium ?? false

  const header = (
    <View
      style={{
        minHeight: TOP_BAR_HEIGHT,
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: GUTTER,
        paddingRight: tokens.space[4],
        gap: tokens.space[3],
      }}
    >
      <View style={{ flex: 1, minWidth: 0, alignSelf: 'stretch', justifyContent: 'center', overflow: 'hidden' }}>
        <Animated.View style={logoStyle} accessibilityElementsHidden={stuck} importantForAccessibility={stuck ? 'no-hide-descendants' : 'auto'}>
          <Logo variant="lockup" size={28} />
        </Animated.View>
        <Animated.View
          accessibilityElementsHidden={!stuck}
          importantForAccessibility={stuck ? 'auto' : 'no-hide-descendants'}
          style={[{ position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] }, barGreetingStyle]}
        >
          <Text variant="headline" numberOfLines={1} style={{ flexShrink: 1 }}>
            {greeting}
          </Text>
          {premium && <PremiumBadge size={18} />}
        </Animated.View>
      </View>
      <View style={{ flexDirection: 'row', gap: tokens.space[3] }}>
        <IconButton icon={MagnifyingGlassIcon} label={t('search.label')} variant="plain" tone="neutral" onPress={() => router.push('/home/search')} />
        <NotificationButton />
        <IconButton icon={GearSixIcon} label={t('profile.settings')} variant="plain" tone="neutral" onPress={() => router.push('/home/settings')} />
      </View>
    </View>
  )

  return (
    <Screen scroll={false} header={header}>
      <TabsScrollView
        tabsRef={tabsRef}
        label={t('home.tabs')}
        initialValue="for-you"
        scroll={scroll}
        onStuckChange={setStuck}
        floating={(tab) =>
          tab === 'creation' &&
          workshop.data && (
            <FloatingButton icon={PlusIcon} onPress={() => router.push('/workshop/new')}>
              {t('workshop.create')}
            </FloatingButton>
          )
        }
        // Tiré vers le bas : les écrans de l'Accueil se relisent (en-tête et rails, sujets suivis, mes sujets).
        onRefresh={() => Promise.all([home.refetch(), followedList.refetch(), workshop.refetch()])}
        header={
          <View style={{ gap: tokens.space[3], paddingHorizontal: GUTTER, paddingTop: tokens.space[4], paddingBottom: tokens.space[3] }}>
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] }}
              onLayout={(event) => {
                titleStart.value = event.nativeEvent.layout.y
                titleLength.value = event.nativeEvent.layout.height
              }}
            >
              <Text variant="title2" style={{ flexShrink: 1 }}>
                {greeting}
              </Text>
              {premium && <PremiumBadge size={22} />}
            </View>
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
