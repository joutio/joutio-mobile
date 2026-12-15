import { NotificationButton } from '@/features/notifications/components/notification-button'
import { useScrollToTop } from 'expo-router'
import { router } from '@/shared/navigation/router'
import { useMemo, useRef, useState } from 'react'
import { ScrollView, View } from 'react-native'
import Animated, { interpolate, useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated'
import {
  Button,
  Chip,
  CompassIcon,
  EmptyState,
  FeedFooter,
  FireIcon,
  IconButton,
  Logo,
  GearSixIcon,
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
  Text,
  TopicCard,
  TopicRow,
  TopTen,
  TOP_TEN_CARD_WIDTH,
  tokens,
  toCategoryCode,
  useHorizontalGesture,
  useTheme,
  WarningCircleIcon,
  HeartIcon,
  compactBarProgress,
  useReducedMotion,
  type CategoryCode,
  type CollapsibleTabsRef,
  TOP_BAR_HEIGHT,
} from '@/design-system'
import { useMe } from '@joutio/client/me'
import { MyTopicsList } from '@/features/authoring'
import { openSettingsPage } from '@/features/settings/components/settings-frame'
import { useMyActivity } from '@/features/profile/hooks/use-profile'
import type { TopicCardView, CatalogueFilters as TopicFilters } from '@joutio/client/topics'
import { tierOf } from '@/shared/utils/tier'
import { topicName } from '@/shared/utils/topic-name'
import { openTopic } from '@/features/topic'
import { useTopicFacets, useTopics } from '@/features/topics/hooks/use-topics'
import { useHome } from '@joutio/client/home'
import { useUnreadCount } from '@joutio/client/notifications'
import { feedFooterProps, pagedQuery } from '@/shared/utils/paging'
import { categoryKey, t, tierKey, useT } from '@/lib/i18n'
import { useSessionUserId } from '@/features/auth'

const LANDSCAPE_WIDTH = 240
const GUTTER = tokens.space[5]

const TABS = [
  { value: 'for-you', label: 'home.forYou' },
  { value: 'followed', label: 'home.followed' },
  { value: 'creation', label: 'home.creation' },
] as const

type Tab = (typeof TABS)[number]['value']

const imageOf = (topic: TopicCardView) => topic.imageUrl ?? undefined
const remainingFollowed = (count: number) => t(count > 1 ? 'home.remainingMany' : 'home.remainingOne', { count })

/** Rail de cartes paysage, sans « Tout voir » (2026-11-13 : la sélection est courte, le catalogue est dans Sujets). */
function TopicRail({ title, topics }: { title: string; topics: TopicCardView[] }) {
  return (
    <View style={{ gap: tokens.space[4] }}>
      <SectionHeader title={title} style={{ paddingHorizontal: GUTTER }} />
      <Rail itemWidth={LANDSCAPE_WIDTH} label={title}>
        {topics.map((topic) => (
          <TopicCard
            key={topic.topicId}
            official={topic.official ?? false}
            title={topicName(topic.names)}
            category={toCategoryCode(topic.category)}
            image={imageOf(topic)}
            onPress={() => openTopic('home', topic)}
          />
        ))}
      </Rail>
    </View>
  )
}

/**
 * Invitation à choisir ses centres d'intérêt (`accueil.md` § 3) : sans intérêt, la sélection « Pour toi » est vide.
 * Ouvre Réglages › Jeu dans la pile de l'Accueil.
 */
function InterestsInvite() {
  const t = useT()
  const { colors, radius } = useTheme()
  return (
    <View style={{ marginHorizontal: GUTTER, padding: tokens.space[5], gap: tokens.space[3], borderRadius: radius.lg, backgroundColor: colors.surface }}>
      <Text variant="headline">{t('home.interestsTitle')}</Text>
      <Text variant="callout" color="muted">
        {t('home.interestsText')}
      </Text>
      <Button style={{ alignSelf: 'flex-start' }} icon={HeartIcon} onPress={() => openSettingsPage('home', 'game')}>
        {t('home.interestsAction')}
      </Button>
    </View>
  )
}

function ForYou({
  trending,
  fresh,
  recommended,
  hasInterests,
}: {
  trending: TopicCardView[]
  fresh: TopicCardView[]
  recommended: TopicCardView[]
  hasInterests: boolean
}) {
  const t = useT()
  const seeAll = () => router.navigate('/topics')
  return (
    <>
      {trending.length > 0 && (
        <TopTen
          topics={trending.map((topic) => ({
            id: topic.topicId,
            title: topicName(topic.names),
            official: topic.official ?? false,
            category: toCategoryCode(topic.category),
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
      {/* « Pour toi » (`recommendedTopics` : intérêts enregistrés, sujets suivis exclus) ; rien si elle est vide. */}
      {hasInterests ? recommended.length > 0 && <TopicRail title={t('home.recommended')} topics={recommended} /> : <InterestsInvite />}
    </>
  )
}

/** Filtres de l'onglet Suivis : tous les sujets suivis, paginés côté serveur (lecture `topics?followed=true`). */
const followedFilters = (categories: readonly CategoryCode[]): TopicFilters => ({ query: '', categories, sort: 'ALPHA', hideFollowed: false, followed: true })

/**
 * Sujets suivis : puces d'univers à sélection multiple (« Tous » par défaut), 20 par page **côté serveur** (l'Accueil
 * n'en renvoie que 10). Liste virtualisée : seules les lignes visibles sont montées. La page suivante arrive par traction
 * en bas de l'onglet (`DragToLoadMore`) ou par le bouton.
 */
function FollowedPage({
  list,
  selected,
  onSelect,
}: {
  list: ReturnType<typeof useTopics>
  selected: CategoryCode[]
  onSelect: (next: CategoryCode[]) => void
}) {
  const t = useT()
  // Les puces d'univers sont un rail horizontal : elles possèdent le geste comme le Top 10.
  const gesture = useHorizontalGesture()
  const facets = useTopicFacets('', true)
  const universes = (facets.data?.categories ?? []).filter((facet) => facet.count > 0).map((facet) => toCategoryCode(facet.category))
  // Une référence par lecture : `extraData` fait rendre de nouveau les lignes visibles quand la liste change.
  const topics = useMemo(() => list.data?.pages.flatMap((page) => page.topics) ?? [], [list.data])
  const total = facets.data
    ? selected.length === 0
      ? facets.data.total
      : facets.data.categories.filter((facet) => selected.includes(toCategoryCode(facet.category))).reduce((sum, facet) => sum + facet.count, 0)
    : undefined
  const toggle = (category: CategoryCode) => onSelect(selected.includes(category) ? selected.filter((item) => item !== category) : [...selected, category])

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
              official={item.official ?? false}
              title={topicName(item.names)}
              category={toCategoryCode(item.category)}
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

/** Contenu d'un onglet selon l'état des données : chargement, erreur, vide, ou la page. */
function TabPage({ tab, home }: { tab: Tab; home: ReturnType<typeof useHome> }) {
  if (tab === 'creation') return <CreationPage />
  return <FeedPage tab={tab} home={home} />
}

/** Onglet Création : Mes sujets (`creation.md` § 1), entrée unique depuis le 2026-11-13. */
function CreationPage() {
  return (
    <TabLoadMoreScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: tokens.space[5], paddingBottom: tokens.space[7] }}>
      <MyTopicsList gutter={GUTTER} />
    </TabLoadMoreScrollView>
  )
}

function FeedPage({ tab, home }: { tab: Exclude<Tab, 'creation'>; home: ReturnType<typeof useHome> }) {
  const t = useT()
  const me = useMe(useSessionUserId())
  const hasInterests = (me.data?.interests ?? []).length > 0
  const followed = tab === 'followed'
  const data = home.data
  const [selected, setSelected] = useState<CategoryCode[]>([])
  const list = useTopics(followedFilters(selected))
  // Un échec (rafraîchissement compris) remplace la vue : jamais le message d'erreur au-dessus d'anciennes sections.
  const failed = home.isError
  const empty = !failed && data && (followed ? data.followedTopics.length === 0 : data.trendingTopics.length === 0 && data.newTopics.length === 0)
  if (followed && data && !failed && !empty) return <FollowedPage list={list} selected={selected} onSelect={setSelected} />
  return (
    <TabLoadMoreScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ gap: tokens.space[7], paddingTop: tokens.space[5], paddingBottom: tokens.space[7] }}
    >
      {home.isPending && <Loading />}
      {home.isError && (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('home.errorTitle')}
          description={t('home.errorText')}
          action={
            <Button style={{ alignSelf: 'center' }} loading={home.isRefetching} onPress={() => void home.refetch()}>
              {t('callback.retry')}
            </Button>
          }
        />
      )}
      {empty && (
        <EmptyState
          icon={CompassIcon}
          title={followed ? t('home.followedEmptyTitle') : t('home.emptyTitle')}
          description={followed ? t('home.followedEmptyText') : t('home.emptyText')}
          action={
            <Button style={{ alignSelf: 'center' }} onPress={() => router.navigate('/topics')}>
              {t('home.explore')}
            </Button>
          }
        />
      )}
      {data && !failed && !empty && !followed && (
        <ForYou trending={data.trendingTopics} fresh={data.newTopics} recommended={data.recommendedTopics ?? []} hasInterests={hasInterests} />
      )}
    </TabLoadMoreScrollView>
  )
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
  const userId = useSessionUserId()
  const unread = useUnreadCount(userId)
  const me = useMe(userId)
  const activity = useMyActivity()
  const streak = activity.data?.currentStreak
  const home = useHome(userId)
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

  const pseudonym = me.data?.pseudonym ?? ''
  const rating = me.data?.progression?.rating
  const tier = rating !== undefined ? tierOf(rating) : undefined
  const greeting = pseudonym ? t('home.hello', { name: pseudonym }) : t('home.helloAnonymous')
  const premium = me.data?.premium ?? false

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
    <Screen inTabs scroll={false} header={header}>
      <TabsScrollView
        tabsRef={tabsRef}
        label={t('home.tabs')}
        initialValue="for-you"
        scroll={scroll}
        onStuckChange={setStuck}
        // Tiré vers le bas : tout l'Accueil se recharge (rails, profil, cloche).
        onRefresh={() => Promise.all([home.refetch(), me.refetch(), unread.refetch()])}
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
              {tier && rating !== undefined && (
                <Badge variant="tier" tier={tier}>
                  {t('common.dotPair', { a: t(tierKey(tier)), b: rating })}
                </Badge>
              )}
              {/* Série en jours, relue sur lecture `player-activity`. */}
              {streak !== undefined && streak > 0 && <Pill icon={FireIcon}>{t(streak > 1 ? 'home.streakMany' : 'home.streakOne', { count: streak })}</Pill>}
            </View>
          </View>
        }
        pages={TABS.map((page) => ({ ...page, label: t(page.label), content: <TabPage tab={page.value} home={home} /> }))}
      />
    </Screen>
  )
}
