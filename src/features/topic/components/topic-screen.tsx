import { useShare } from '@/features/share'
import { useLocalSearchParams } from 'expo-router'
import { router } from '@/shared/navigation/router'
import { useState } from 'react'
import { View } from 'react-native'
import {
  Button,
  CheckIcon,
  showDialog,
  CollapsibleTabsScreen,
  EmptyState,
  HeartIcon,
  IconButton,
  LightningIcon,
  ParallaxScreen,
  DotsThreeVerticalIcon,
  FlagIcon,
  Menu,
  BarButton,
  ShareNetworkIcon,
  PencilSimpleIcon,
  Skeleton,
  ProgressBar,
  Stat,
  TabScrollView,
  Pill,
  Text,
  useTheme,
  toCategoryCode,
  tokens,
  WarningCircleIcon,
} from '@/design-system'
import { useSessionScreen } from '@joutio/client/account'
import { useTopicScreen, type TopicItem, type TopicScreen as TopicScreenData } from '@joutio/client/topics'
import { useAskAccount, useIsGuest } from '@/features/auth'
import { useBotDifficulty, useStartTraining } from '@/features/play/hooks/use-play'
import { useFollowTopic } from '../hooks/use-topic'
import { formatNumber, tierLabel } from '../lib/format'
import type { WallPostMock } from '../lib/wall-mocks'
import { BoardTab, TopicBoard } from './board-tab'
import { BotLevelSheet, DuelSheet } from './duel-sheet'
import { GamesTab } from './games-tab'
import { ProgressTab } from './progress-tab'
import { CommentsSheet, PostSheet, useWall, WallTab } from './wall-tab'
import { categoryKey, t, useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'

// MVP : conserver le Mur et ses maquettes pour sa réactivation.
const WALL_ENABLED: boolean = false

const _TABS = [
  { value: 'games', label: 'topic.tabGames' },
  { value: 'board', label: 'topic.tabBoard' },
  ...(WALL_ENABLED ? [{ value: 'wall' as const, label: 'mobile.topic.wall' }] : []),
  { value: 'progress', label: 'topic.tabProgress' },
] as const
type Tab = (typeof _TABS)[number]['value']

/** Paramètres de navigation : l'en-tête s'affiche sans attendre l'écran. */
export interface TopicRouteParams {
  id: string
  name?: string
  image?: string
  category?: string
  [key: string]: string | undefined
}

export type TopicStack = 'home' | 'topics' | 'profile' | 'social'

const TOPIC_PATH = { home: '/home/topic/[id]', topics: '/topics/[id]', profile: '/profile/topic/[id]', social: '/social/topic/[id]' } as const
const RANKINGS_PATH = { home: '/home/rankings', topics: '/topics/rankings', profile: '/profile/rankings', social: '/social/rankings' } as const
const HISTORY_PATH = { home: '/home/history', topics: '/topics/history', profile: '/profile/history', social: '/social/history' } as const

/** Ouvre la Fiche sujet depuis un onglet (Accueil, Sujets, Profil ou Social), dans la pile de cet onglet. */
export function openTopic(tab: TopicStack, topic: TopicItem) {
  router.push({
    pathname: TOPIC_PATH[tab],
    params: { id: topic.topicId, name: topic.name, image: topic.bannerUrl ?? undefined, category: topic.category },
  })
}

function Loading() {
  return (
    <TabScrollView contentContainerStyle={{ gap: tokens.space[4], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2] }}>
      <Skeleton shape="row" />
      <Skeleton shape="card" />
      <Skeleton shape="card" />
    </TabScrollView>
  )
}

/** Ce que les deux fiches ont en commun : l'écran, son image, son titre et ses actions. */
function useTopicPage(stack: TopicStack) {
  const t = useT()
  const params = useLocalSearchParams<TopicRouteParams>()
  const topicId = params.id
  // L'écran s'ouvre tout de suite (titre et image viennent de la navigation), des squelettes à la place du contenu.
  const screen = useTopicScreen(topicId)
  const shareLink = useShare()
  const data = screen.data
  // Nom et description dans la langue du joueur, repli français (serveur).
  const name = data?.name ?? params.name ?? ''
  const category = data?.category ?? toCategoryCode(params.category)
  const header = {
    image: data ? (data.bannerUrl ?? undefined) : params.image,
    title: name,
    official: data?.official ?? false,
    eyebrow: <Pill category={category}>{t(categoryKey(category))}</Pill>,
    onBack: () => router.back(),
    onRefresh: () => screen.refetch(),
    actions: (
      <>
        {data && data.actions.length > 0 && (
          <BarButton icon={PencilSimpleIcon} label={t('topic.edit')} onPress={() => router.push({ pathname: '/workshop/[id]', params: { id: topicId } })} />
        )}
        <BarButton
          icon={ShareNetworkIcon}
          label={t('profile.share')}
          onPress={() => shareLink({ kind: 'topic', id: topicId, message: t('share.topicText', { topic: name }), title: t('share.topicTitle') })}
        />
        {data && (
          <Menu
            items={[
              {
                label: t('topicReport.action'),
                icon: FlagIcon,
                onPress: () => router.push({ pathname: '/report/topic/[topicId]', params: { topicId, name } }),
              },
            ]}
          >
            {(open) => <BarButton icon={DotsThreeVerticalIcon} label={t('player.more')} onPress={open} />}
          </Menu>
        )}
      </>
    ),
  }
  return { topicId, screen, data, name, category, description: data?.description ?? null, header, rankingsPath: RANKINGS_PATH[stack] }
}

function TopicError({ screen }: { screen: ReturnType<typeof useTopicScreen> }) {
  const t = useT()
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: tokens.space[5] }}>
      <EmptyState
        icon={WarningCircleIcon}
        title={t('topic.errorTitle')}
        description={errorText(screen.error)}
        action={
          <View style={{ alignSelf: 'center', flexDirection: 'row', gap: tokens.space[3] }}>
            <Button variant="gray" tone="neutral" onPress={() => router.back()}>
              {t('topic.back')}
            </Button>
            <Button loading={screen.isRefetching} onPress={() => void screen.refetch()}>
              {t('callback.retry')}
            </Button>
          </View>
        }
      />
    </View>
  )
}

/** Les chiffres du sujet ; un invité ne progresse pas, il n'a pas de maîtrise. */
function TopicStats({ data, guest = false }: { data: TopicScreenData | undefined; guest?: boolean }) {
  const t = useT()
  const stats = [
    ...(guest ? [] : [{ label: t('topic.mastery'), value: data ? tierLabel(data.mastery.tier) : '—' }]),
    { label: t('topic.followers'), value: data ? formatNumber(data.followers) : '—' },
    { label: t('topic.questions'), value: data ? formatNumber(data.questions) : '—' },
  ]
  return (
    <View style={{ flexDirection: 'row', gap: tokens.space[3] }}>
      {data
        ? stats.map((stat) => <Stat key={stat.label} {...stat} compact />)
        : stats.map((stat) => <Skeleton key={stat.label} shape="card" style={{ flex: 1, height: 76 }} />)}
    </View>
  )
}

/** Fiche sujet (`design/specs/screens/fiche-sujet.md`), celle du joueur ou celle d'un invité. */
export function TopicScreen({ stack = 'home' }: { stack?: TopicStack }) {
  return useIsGuest() ? <GuestTopic stack={stack} /> : <PlayerTopic stack={stack} />
}

/** La fiche d'un invité : s'entraîner, les chiffres du sujet et son classement, sans onglets. Suivre demande un compte. */
function GuestTopic({ stack }: { stack: TopicStack }) {
  const t = useT()
  const ask = useAskAccount()
  const { topicId, screen, data, name, category, description, header, rankingsPath } = useTopicPage(stack)
  const training = useStartTraining()
  const difficulty = useBotDifficulty((state) => state.difficulty)
  const [levelOpen, setLevelOpen] = useState(false)
  if (screen.isError) return <TopicError screen={screen} />
  return (
    <>
      <ParallaxScreen
        {...header}
        intro={
          <View style={{ gap: tokens.space[4] }}>
            {!!description && <Text color="muted">{description}</Text>}
            <View style={{ flexDirection: 'row', gap: tokens.space[3] }}>
              <Button full icon={LightningIcon} style={{ flex: 65 }} disabled={!data || data.closed} onPress={() => setLevelOpen(true)}>
                {t('guest.train')}
              </Button>
              <Button
                full
                variant="tinted"
                style={{ flex: 35 }}
                onPress={() => ask('follow', { pathname: TOPIC_PATH[stack], params: { id: topicId, name, category } })}
              >
                {t('topic.follow')}
              </Button>
            </View>
            <TopicStats data={data} guest />
          </View>
        }
      >
        <View style={{ flexGrow: 1, gap: tokens.space[4], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }}>
          <TopicBoard topicId={topicId} topicName={name} rows={data?.leaderboard} me={null} rankingsPath={rankingsPath} />
        </View>
      </ParallaxScreen>
      <BotLevelSheet
        open={levelOpen}
        onClose={() => setLevelOpen(false)}
        topicName={name}
        pending={training.isPending}
        onStart={() => training.mutate({ topicId, difficulty }, { onSuccess: () => setLevelOpen(false) })}
      />
    </>
  )
}

/**
 * La fiche d'un joueur : image en parallaxe, actions et chiffres du sujet, onglets Parties, Classement et Progression (Mur conservé,
 * désactivé pour le MVP), tous lus sur `TopicScreen`. Tirer relit l'écran.
 */
function PlayerTopic({ stack }: { stack: TopicStack }) {
  const t = useT()
  const { topicId, screen, data, name, category, description, header, rankingsPath } = useTopicPage(stack)
  const pseudonym = useSessionScreen().data?.player?.pseudonym ?? t('mobile.authoring.me')
  const follow = useFollowTopic(topicId)
  const wall = useWall(pseudonym)

  const [duelOpen, setDuelOpen] = useState(false)
  const [postOpen, setPostOpen] = useState(false)
  const [commented, setCommented] = useState<WallPostMock>()

  const followed = data?.following ?? false

  const toggleFollow = () => {
    // Une requête en cours : on ignore les appuis répétés.
    if (!data || follow.isPending) return
    if (!followed) return follow.mutate(true)
    // Ne plus suivre se confirme : on évite les allers-retours en rafale (et les notifications d'abonnés qui vont avec).
    showDialog({
      title: t('topic.unfollowTitle', { name }),
      message: t('topic.unfollowText'),
      icon: HeartIcon,
      tone: 'danger',
      actions: [
        { label: t('topic.unfollow'), tone: 'destructive', onPress: () => void follow.mutate(false) },
        { label: t('topic.cancel'), variant: 'plain' },
      ],
    })
  }
  if (screen.isError) return <TopicError screen={screen} />

  return (
    <>
      <CollapsibleTabsScreen<Tab>
        {...header}
        intro={
          <View style={{ gap: tokens.space[4] }}>
            {/* Description du sujet, sous le titre de l'image (2026-11-13), saisie dans l'atelier. */}
            {!!description && <Text color="muted">{description}</Text>}
            <View style={{ flexDirection: 'row', gap: tokens.space[3] }}>
              {/* 65 / 35 : le duel est l'action principale. */}
              <Button full icon={LightningIcon} style={{ flex: 65 }} disabled={!data || data.closed || follow.isPending} onPress={() => setDuelOpen(true)}>
                {t('topic.duel')}
              </Button>
              <Button
                full
                icon={followed ? CheckIcon : undefined}
                variant={followed ? 'gray' : 'tinted'}
                tone={followed ? 'neutral' : 'accent'}
                disabled={!data}
                accessibilityState={{ selected: followed }}
                loading={follow.isPending}
                style={{ flex: 35 }}
                onPress={toggleFollow}
              >
                {followed ? t('topic.followed') : t('topic.follow')}
              </Button>
            </View>
            <TopicStats data={data} />
            {/* Questions déjà jouées sur le total du sujet, en carte comme les sections Bilan, sans titre (`fiche-sujet.md`
                § 1, 2026-11-07) : « Progression » seul ne disait pas ce qui progressait. */}
            {data && <PlayedQuestions done={data.playedQuestions} total={data.questions} />}
          </View>
        }
        tabsLabel={t('topic.tabs')}
        initialTab="games"
        tabs={[
          {
            value: 'games',
            label: t('topic.tabGames'),
            content: <GamesTab topicId={topicId} topicName={name} games={data?.recentGames} total={data?.totalGames ?? 0} historyPath={HISTORY_PATH[stack]} />,
          },
          {
            value: 'board',
            label: t('topic.tabBoard'),
            content: (
              <BoardTab
                topicId={topicId}
                topicName={name}
                rows={data?.leaderboard}
                me={data?.me ?? null}
                rankingsPath={rankingsPath}
              />
            ),
          },
          ...(WALL_ENABLED ? [{ value: 'wall' as const, label: t('mobile.topic.wall'), content: <WallTab wall={wall} onComment={setCommented} /> }] : []),
          {
            value: 'progress',
            label: t('topic.tabProgress'),
            content: data ? <ProgressTab topicId={topicId} topicName={name} mastery={data.mastery} titles={data.titles} /> : <Loading />,
          },
        ]}
        floating={(active) =>
          WALL_ENABLED && active === 'wall' ? (
            <IconButton
              icon={PencilSimpleIcon}
              label={t('mobile.topic.shareAnecdote')}
              variant="filled"
              tone="accent"
              size="L"
              onPress={() => setPostOpen(true)}
            />
          ) : undefined
        }
      />
      <DuelSheet open={duelOpen} onClose={() => setDuelOpen(false)} topic={{ topicId, name, category }} />
      <PostSheet open={postOpen} onClose={() => setPostOpen(false)} topic={name} onPublish={wall.publish} />
      <CommentsSheet post={commented} me={pseudonym} onClose={() => setCommented(undefined)} />
    </>
  )
}

const questionsLabel = (count: number) => t(count > 1 ? 'topic.questionsMany' : 'topic.questionsOne', { count: formatNumber(count) })

/** Questions jouées : la part du sujet déjà vue en duel, et ce qui reste à découvrir. */
function PlayedQuestions({ done, total }: { done: number; total: number }) {
  const t = useT()
  const { colors, radius } = useTheme()
  const left = Math.max(0, total - done)
  const percent = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0
  return (
    <View style={{ gap: tokens.space[2], borderRadius: radius.lg, backgroundColor: colors.surface, padding: tokens.space[5] }}>
      <ProgressBar label={t('topic.played', { done: formatNumber(done), total: questionsLabel(total) })} value={percent} showValue />
      <Text variant="caption" color="muted">
        {left === 0 ? t('topic.allPlayed') : t('topic.leftToPlay', { count: questionsLabel(left) })}
      </Text>
    </View>
  )
}
