import { topicDescription } from '@joutio/client/authoring'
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
  DotsThreeVerticalIcon,
  FlagIcon,
  Menu,
  ParallaxIconButton,
  ShareNetworkIcon,
  PencilSimpleIcon,
  Skeleton,
  ProgressBar,
  Stat,
  TabScrollView,
  useTransitionDone,
  Pill,
  Text,
  useTheme,
  toCategoryCode,
  tokens,
  WarningCircleIcon,
} from '@/design-system'
import { useMe } from '@joutio/client/me'
import { topicName } from '@/shared/utils/topic-name'
import { useFollowTopic, useTopicLeaderboard, useTopicOverview } from '../hooks/use-topic'
import { formatNumber, tierLabel } from '../lib/format'
import type { WallPostMock } from '../lib/wall-mocks'
import { BOARD_TOP, BoardTab, MyBoardRow } from './board-tab'
import { DuelSheet } from './duel-sheet'
import { ReportTopicSheet } from './report-topic-sheet'
import { GamesTab } from './games-tab'
import { ProgressTab } from './progress-tab'
import { CommentsSheet, PostSheet, useWall, WallTab } from './wall-tab'
import { categoryKey, t, useT } from '@/lib/i18n'
import { useSessionUserId } from '@/features/auth'

// MVP : conserver le Mur et ses maquettes pour sa réactivation.
const WALL_ENABLED: boolean = false

const _TABS = [
  { value: 'games', label: 'topic.tabGames' },
  { value: 'board', label: 'topic.tabBoard' },
  ...(WALL_ENABLED ? [{ value: 'wall' as const, label: 'mobile.topic.wall' }] : []),
  { value: 'progress', label: 'topic.tabProgress' },
] as const
type Tab = (typeof _TABS)[number]['value']

/** Paramètres de navigation : l'en-tête s'affiche sans attendre l'overview. */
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
export function openTopic(
  tab: TopicStack,
  topic: { topicId: string; names: Record<string, string>; bannerUrl: string | null; imageUrl: string | null; category: string | null },
) {
  router.push({
    pathname: TOPIC_PATH[tab],
    params: { id: topic.topicId, name: topicName(topic.names), image: topic.bannerUrl ?? topic.imageUrl ?? undefined, category: topic.category ?? undefined },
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

/**
 * Fiche sujet (`design/specs/screens/fiche-sujet.md`) : image en parallaxe, actions et chiffres du sujet, onglets
 * Parties, Classement et Progression (Mur conservé, désactivé pour le MVP). Tirer recharge toute la page.
 */
export function TopicScreen({ stack = 'home' }: { stack?: TopicStack }) {
  const t = useT()
  const params = useLocalSearchParams<TopicRouteParams>()
  const topicId = params.id
  const me = useMe(useSessionUserId())
  const pseudonym = me.data?.pseudonym ?? t('mobile.authoring.me')
  const overview = useTopicOverview(topicId)
  // L'écran s'ouvre tout de suite (titre et image viennent de la navigation) ; le contenu lourd attend la fin de la
  // transition, des squelettes à sa place.
  const ready = useTransitionDone()
  const board = useTopicLeaderboard(topicId, ready)
  const follow = useFollowTopic(topicId)
  const wall = useWall(pseudonym)

  const [duelOpen, setDuelOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [postOpen, setPostOpen] = useState(false)
  const [commented, setCommented] = useState<WallPostMock>()

  const data = overview.data
  const topic = data?.topic
  // Description dans la langue du joueur, sinon la française (2026-11-13).
  const description = topic ? topicDescription(topic, me.data?.language ?? 'fr') : null
  const name = topic ? topicName(topic.names) : (params.name ?? '')
  const category = toCategoryCode(topic?.category ?? params.category)
  const image = topic?.bannerUrl ?? topic?.imageUrl ?? params.image ?? undefined
  const followed = topic?.followed ?? false

  const myEntry = board.data?.me
  // Ligne du joueur sous le classement, quand il est hors du top : l'onglet affiché est lu par `bottomBar`, l'écran ne
  // tient pas d'état d'onglet (changer d'onglet ne le rend pas de nouveau).
  const myRowBelow = myEntry !== undefined && myEntry !== null && myEntry.rank > BOARD_TOP

  const toggleFollow = () => {
    // Une requête en cours : on ignore les appuis répétés.
    if (!topic || follow.isPending) return
    if (!followed) return follow.mutate(true)
    // Ne plus suivre se confirme : on évite les allers-retours en rafale (et les notifications d'abonnés qui vont avec).
    showDialog({
      title: t('topic.unfollowTitle', { name }),
      message: t('topic.unfollowText'),
      icon: HeartIcon,
      tone: 'danger',
      sheet: true,
      actions: [
        { label: t('topic.unfollow'), tone: 'destructive', onPress: () => follow.mutate(false) },
        { label: t('topic.cancel'), variant: 'plain' },
      ],
    })
  }
  const shareLink = useShare()
  const share = () => shareLink({ kind: 'topic', id: topicId, message: t('share.topicText', { topic: name }), title: t('share.topicTitle') })

  if (overview.isError) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: tokens.space[5] }}>
        <EmptyState
          icon={WarningCircleIcon}
          title={t('topic.errorTitle')}
          description={t('home.errorText')}
          action={
            <View style={{ alignSelf: 'center', flexDirection: 'row', gap: tokens.space[3] }}>
              <Button variant="gray" tone="neutral" onPress={() => router.back()}>
                {t('topic.back')}
              </Button>
              <Button loading={overview.isRefetching} onPress={() => void overview.refetch()}>
                {t('callback.retry')}
              </Button>
            </View>
          }
        />
      </View>
    )
  }

  const stats = [
    { label: t('topic.mastery'), value: data?.myProgress ? tierLabel(data.myProgress.tier) : '—' },
    { label: t('topic.followers'), value: topic ? formatNumber(topic.followersCount) : '—' },
    { label: t('topic.questions'), value: topic ? formatNumber(topic.questionsCount) : '—' },
  ]

  return (
    <>
      <CollapsibleTabsScreen<Tab>
        image={image}
        title={name}
        official={topic?.official ?? false}
        eyebrow={<Pill category={category}>{t(categoryKey(category))}</Pill>}
        onBack={() => router.back()}
        barTitleStart
        right={
          <>
            {overview.data?.permissions?.canContribute && (
              <ParallaxIconButton
                icon={PencilSimpleIcon}
                label={t('mobile.topic.edit')}
                onPress={() => router.push({ pathname: '/workshop/[id]', params: { id: topicId } })}
              />
            )}
            <ParallaxIconButton icon={ShareNetworkIcon} label={t('profile.share')} onPress={share} />
            {topic && (
              <Menu items={[{ label: t('topicReport.action'), icon: FlagIcon, onPress: () => setReportOpen(true) }]}>
                {(open) => <ParallaxIconButton icon={DotsThreeVerticalIcon} label={t('player.more')} onPress={open} />}
              </Menu>
            )}
          </>
        }
        intro={
          <View style={{ gap: tokens.space[4] }}>
            {/* Description du sujet, sous le titre de l'image (2026-11-13), saisie dans l'atelier. */}
            {!!description && <Text color="muted">{description}</Text>}
            <View style={{ flexDirection: 'row', gap: tokens.space[3] }}>
              {/* 65 / 35 : le duel est l'action principale. */}
              <Button full icon={LightningIcon} style={{ flex: 65 }} disabled={topic?.status !== 'PUBLISHED'} onPress={() => setDuelOpen(true)}>
                {t('topic.duel')}
              </Button>
              <Button
                full
                icon={followed ? CheckIcon : undefined}
                variant={followed ? 'gray' : 'tinted'}
                tone={followed ? 'neutral' : 'accent'}
                disabled={!topic}
                accessibilityState={{ selected: followed }}
                loading={follow.isPending}
                style={{ flex: 35 }}
                onPress={toggleFollow}
              >
                {followed ? t('topic.followed') : t('topic.follow')}
              </Button>
            </View>
            {topic?.status === 'DRAFT' && <Text color="muted">{t('topic.draft')}</Text>}
            <View style={{ flexDirection: 'row', gap: tokens.space[3] }}>
              {data
                ? stats.map((stat) => <Stat key={stat.label} {...stat} compact />)
                : stats.map((stat) => <Skeleton key={stat.label} shape="card" style={{ flex: 1, height: 76 }} />)}
            </View>
            {/* Questions déjà jouées sur le total du sujet, en carte comme les sections Bilan, sans titre (`fiche-sujet.md`
                § 1, 2026-11-07) : « Progression » seul ne disait pas ce qui progressait. */}
            {data && (
              <PlayedQuestions
                done={data.myProgress?.completedQuestions ?? 0}
                total={data.myProgress?.totalQuestions ?? data.topic.questionsCount}
                percent={data.myProgress?.completionPercent ?? 0}
              />
            )}
          </View>
        }
        tabsLabel={t('topic.tabs')}
        initialTab="games"
        tabs={[
          {
            value: 'games',
            label: t('topic.tabGames'),
            content: <GamesTab topicId={topicId} topicName={name} historyPath={HISTORY_PATH[stack]} />,
          },
          {
            value: 'board',
            label: t('topic.tabBoard'),
            content: <BoardTab topicId={topicId} topicName={name} rankingsPath={RANKINGS_PATH[stack]} bottomInset={myRowBelow ? 64 : 0} />,
          },
          ...(WALL_ENABLED ? [{ value: 'wall' as const, label: t('mobile.topic.wall'), content: <WallTab wall={wall} onComment={setCommented} /> }] : []),
          { value: 'progress', label: t('topic.tabProgress'), content: data ? <ProgressTab overview={data} /> : <Loading /> },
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
        bottomBar={(active) => (active === 'board' && myRowBelow ? <MyBoardRow entry={myEntry} /> : undefined)}
        onRefresh={() => Promise.all([overview.refetch(), board.refetch()])}
      />
      <DuelSheet open={duelOpen} onClose={() => setDuelOpen(false)} topic={{ topicId, name, category }} />
      <ReportTopicSheet open={reportOpen} onClose={() => setReportOpen(false)} topicId={topicId} name={name} />
      <PostSheet open={postOpen} onClose={() => setPostOpen(false)} topic={name} onPublish={wall.publish} />
      <CommentsSheet post={commented} me={pseudonym} onClose={() => setCommented(undefined)} />
    </>
  )
}

const questionsLabel = (count: number) => t(count > 1 ? 'topic.questionsMany' : 'topic.questionsOne', { count: formatNumber(count) })

/** Questions jouées : la part du sujet déjà vue en duel, et ce qui reste à découvrir. */
function PlayedQuestions({ done, total, percent }: { done: number; total: number; percent: number }) {
  const t = useT()
  const { colors, radius } = useTheme()
  const left = Math.max(0, total - done)
  return (
    <View style={{ gap: tokens.space[2], borderRadius: radius.lg, backgroundColor: colors.surface, padding: tokens.space[5] }}>
      <ProgressBar label={t('topic.played', { done: formatNumber(done), total: questionsLabel(total) })} value={percent} showValue />
      <Text variant="caption" color="muted">
        {left === 0 ? t('topic.allPlayed') : t('topic.leftToPlay', { count: questionsLabel(left) })}
      </Text>
    </View>
  )
}
