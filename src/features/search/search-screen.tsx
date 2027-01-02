import { useLocalSearchParams } from 'expo-router'
import { router } from '@/shared/navigation/router'
import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Button,
  ClockCounterClockwiseIcon,
  EmptyState,
  ListGroup,
  ListRow,
  MagnifyingGlassIcon,
  PlayerRow,
  SearchPageBar,
  SectionHeader,
  Skeleton,
  tokens,
  TopicRow,
  useTheme,
  WarningCircleIcon,
  WifiSlashIcon,
  TopBannerFrame,
  useScreenTopInset,
} from '@/design-system'
import type { PlayerRowItem } from '@joutio/client/player'
import type { TopicItem } from '@joutio/client/topics'
import { openTopic } from '@/features/topic'
import { useOnline } from '@/shared/hooks/use-online'
import { playerAvatar } from '@/shared/utils/avatar'
import { useRecentSearches, useSuggestions } from './use-search'
import { useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'

export type SearchStack = 'home' | 'topics' | 'social'

const PLAYER_PATH = { home: '/home/player/[id]', topics: '/topics/player/[id]', social: '/social/player/[id]' } as const

/** Un sujet trouvé : la ligne ouvre sa fiche dans la pile de l'onglet. */
function TopicResult({ topic, stack, last, onOpen }: { topic: TopicItem; stack: SearchStack; last: boolean; onOpen: (label: string) => void }) {
  return (
    <TopicRow
      title={topic.name}
      official={topic.official}
      category={topic.category}
      pictogram={topic.pictogramUrl ?? undefined}
      image={topic.bannerUrl ?? undefined}
      onPress={() => {
        onOpen(topic.name)
        openTopic(stack, topic)
      }}
      last={last}
    />
  )
}

/** Un joueur trouvé (`PlayerRowItem`) : la ligne ouvre sa fiche. */
function PlayerResult({ row: { player }, stack, last, onOpen }: { row: PlayerRowItem; stack: SearchStack; last: boolean; onOpen: (label: string) => void }) {
  const t = useT()
  return (
    <PlayerRow
      name={player.pseudonym}
      premium={player.premium}
      sub={player.suspended ? t('onboarding.ended.suspendedTitle') : undefined}
      src={playerAvatar(player)}
      chevron
      onPress={() => {
        onOpen(player.pseudonym)
        router.push({ pathname: PLAYER_PATH[stack], params: { id: player.playerId } })
      }}
      last={last}
    />
  )
}

/**
 * Recherche globale (`recherche.md`, 2026-11-07) : un champ (focus à l'ouverture), les recherches récentes tant qu'il
 * est vide, puis les sujets et les joueurs (`SearchScreen`). Un résultat entre dans les récentes et ouvre sa
 * fiche dans la pile de l'onglet (Accueil ou Sujets). Ouverte depuis Sujets, elle reprend le texte déjà saisi.
 */
export function SearchScreen({ stack }: { stack: SearchStack }) {
  const t = useT()
  const { colors } = useTheme()
  const screenTop = useScreenTopInset()
  // Sans barre d'onglets : le clavier en prend la place.
  const bottomInset = useSafeAreaInsets().bottom
  const online = useOnline()
  const { q } = useLocalSearchParams<{ q?: string }>()
  const [query, setQuery] = useState(q ?? '')
  const results = useSuggestions(query)
  const { recents, remember, clear } = useRecentSearches()
  const topics = results.data?.topics ?? []
  const players = results.data?.players ?? []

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
          description={errorText(results.error)}
          action={
            <Button loading={results.isRefetching} onPress={() => void results.refetch()}>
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
              {topics.map((topic, index) => (
                <TopicResult key={topic.topicId} topic={topic} stack={stack} onOpen={remember} last={index === topics.length - 1} />
              ))}
            </ListGroup>
          </View>
        )}
        {players.length > 0 && (
          <View style={{ gap: tokens.space[3] }}>
            <SectionHeader title={t('board.scope')} />
            <ListGroup surface="surface">
              {players.map((row, index) => (
                <PlayerResult key={row.player.playerId} row={row} stack={stack} onOpen={remember} last={index === players.length - 1} />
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
        <SearchPageBar
          value={query}
          onChange={setQuery}
          onClose={() => router.back()}
          closeLabel={t('ds.backTo', { back: t(`nav.${stack}`) })}
          placeholder={t('search.placeholder')}
          label={t('search.label')}
          autoFocus={!q}
        />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            flexGrow: 1,
            gap: tokens.space[6],
            paddingHorizontal: tokens.space[5],
            paddingTop: tokens.space[2],
            paddingBottom: tokens.space[7] + bottomInset,
          }}
        >
          {content()}
        </ScrollView>
      </View>
    </TopBannerFrame>
  )
}
