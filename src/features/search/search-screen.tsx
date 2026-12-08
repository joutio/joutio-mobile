import { useLocalSearchParams } from 'expo-router'
import { router } from '@/shared/navigation/router'
import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import {
  Button,
  ClockCounterClockwiseIcon,
  EmptyState,
  ListGroup,
  ListRow,
  MagnifyingGlassIcon,
  PlayerRow,
  SearchField,
  SectionHeader,
  Skeleton,
  toCategoryCode,
  tokens,
  TopicRow,
  useTheme,
  WarningCircleIcon,
  WifiSlashIcon,
  tabBarScrollInsets,
  useTabBarInset,
  TopBannerFrame,
  useScreenTopInset,
} from '@/design-system'
import { usePlayerIdentity } from '@/features/me'
import { openTopic } from '@/features/topic'
import { useOnline } from '@/shared/hooks/use-online'
import { usePlayerRef } from '@joutio/client/profile'
import { useTopic } from '@joutio/client/topics'
import { avatarSvg } from '@/shared/utils/avatar'
import { topicName } from '@/shared/utils/topic-name'
import { useRecentSearches, useSuggestions } from './use-search'
import { useT } from '@/lib/i18n'

export type SearchStack = 'home' | 'social'

const PLAYER_PATH = { home: '/home/player/[id]', social: '/social/player/[id]' } as const

/** Un sujet trouvé, composé depuis sa ressource `topic` ; rien s'il a disparu. */
function TopicResult({ topicId, stack, last, onOpen }: { topicId: string; stack: SearchStack; last: boolean; onOpen: (label: string) => void }) {
  const topic = useTopic(topicId).data
  if (topic === undefined) return <Skeleton shape="row" />
  if (topic === null) return null
  const name = topicName(topic.names)
  return (
    <TopicRow
      title={name}
      official={topic.official}
      category={toCategoryCode(topic.category ?? undefined)}
      pictogram={topic.pictogramUrl ?? undefined}
      image={topic.imageUrl ?? undefined}
      onPress={() => {
        onOpen(name)
        openTopic(stack, { topicId, names: topic.names, bannerUrl: topic.bannerUrl ?? null, imageUrl: topic.imageUrl ?? null, category: topic.category })
      }}
      last={last}
    />
  )
}

/** Un joueur trouvé, composé depuis `profile` et `user-status`. */
function PlayerResult({ userId, stack, last, onOpen }: { userId: string; stack: SearchStack; last: boolean; onOpen: (label: string) => void }) {
  const t = useT()
  const identity = usePlayerIdentity()
  const player = usePlayerRef(userId).data
  if (!player) return <Skeleton shape="row" />
  return (
    <PlayerRow
      name={player.pseudonym}
      premium={identity.premium(player, userId)}
      sub={player.suspended ? t('onboarding.ended.suspendedTitle') : undefined}
      src={avatarSvg(player.avatarOptions, userId) ?? undefined}
      chevron
      onPress={() => {
        onOpen(player.pseudonym)
        router.push({ pathname: PLAYER_PATH[stack], params: { id: userId } })
      }}
      last={last}
    />
  )
}

/**
 * Recherche globale (`recherche.md`, 2026-11-07) : un champ (focus à l'ouverture), les recherches récentes tant qu'il
 * est vide, puis les sujets et les joueurs (`GET /api/suggestions`). Un résultat entre dans les récentes et ouvre sa
 * fiche dans la pile de l'onglet (Accueil ou Social).
 */
export function SearchScreen({ stack }: { stack: SearchStack }) {
  const t = useT()
  // Fin de liste au-dessus de la tab bar native iOS (`useTabBarInset`).
  const tabInset = useTabBarInset()
  const { colors } = useTheme()
  const screenTop = useScreenTopInset()
  const online = useOnline()
  const { q } = useLocalSearchParams<{ q?: string }>()
  const [query, setQuery] = useState(q ?? '')
  const results = useSuggestions(query)
  const { recents, remember, clear } = useRecentSearches()
  const topics = results.data?.topicIds ?? []
  const players = results.data?.playerIds ?? []

  const content = () => {
    if (!online) return <EmptyState icon={WifiSlashIcon} title={t('search.offline')} description={t('search.offlineText')} />
    if (!results.searching) {
      if (recents.length === 0) return <EmptyState icon={MagnifyingGlassIcon} title={t('search.emptyTitle')} description={t('search.emptyText')} />
      return (
        <View style={{ gap: tokens.space[3] }}>
          <SectionHeader
            title={t('search.recents')}
            action={
              <Button variant="plain" size="S" onPress={clear}>
                {t('search.clear')}
              </Button>
            }
          />
          <ListGroup surface="surface">
            {recents.map((item, index) => (
              <ListRow
                key={item}
                icon={ClockCounterClockwiseIcon}
                label={item}
                control="chevron"
                onPress={() => setQuery(item)}
                last={index === recents.length - 1}
              />
            ))}
          </ListGroup>
        </View>
      )
    }
    if (results.settling || results.isPending)
      return (
        <View accessibilityLabel={t('home.loading')} style={{ gap: tokens.space[3] }}>
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} shape="row" />
          ))}
        </View>
      )
    if (results.isError)
      return (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('mobile.search.failed')}
          description={t('home.errorText')}
          action={
            <Button style={{ alignSelf: 'center' }} loading={results.isRefetching} onPress={() => void results.refetch()}>
              {t('callback.retry')}
            </Button>
          }
        />
      )
    if (topics.length === 0 && players.length === 0)
      return <EmptyState icon={MagnifyingGlassIcon} title={t('search.noResult', { query: query.trim() })} description={t('search.noResultText')} />
    return (
      <>
        {topics.length > 0 && (
          <View style={{ gap: tokens.space[3] }}>
            <SectionHeader title={t('nav.topics')} />
            <ListGroup surface="surface">
              {topics.map((topicId, index) => (
                <TopicResult key={topicId} topicId={topicId} stack={stack} onOpen={remember} last={index === topics.length - 1} />
              ))}
            </ListGroup>
          </View>
        )}
        {players.length > 0 && (
          <View style={{ gap: tokens.space[3] }}>
            <SectionHeader title={t('board.scope')} />
            <ListGroup surface="surface">
              {players.map((userId, index) => (
                <PlayerResult key={userId} userId={userId} stack={stack} onOpen={remember} last={index === players.length - 1} />
              ))}
            </ListGroup>
          </View>
        )}
      </>
    )
  }

  return (
    <TopBannerFrame style={{ backgroundColor: colors.bg }}>
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: screenTop }}>
        <View style={{ paddingHorizontal: tokens.space[5], paddingVertical: tokens.space[2] }}>
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder={t('search.placeholder')}
            label={t('search.label')}
            autoFocus
            onCancel={() => (query ? setQuery('') : router.back())}
          />
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          {...tabBarScrollInsets(tabInset)}
          contentContainerStyle={{
            gap: tokens.space[6],
            paddingHorizontal: tokens.space[5],
            paddingTop: tokens.space[2],
            paddingBottom: tokens.space[7],
          }}
        >
          {content()}
        </ScrollView>
      </View>
    </TopBannerFrame>
  )
}
