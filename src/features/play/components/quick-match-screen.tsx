import { useConnectionStatus } from '@joutio/client/core'
import { countryFlag, countryName } from '@joutio/client/core/geo'
import {
  searchRefusalOf,
  searchSecondsOf,
  useCancelRoom,
  useRoomScreen,
  useSearchesScreen,
  useSeekerDeck,
  winRateOf,
  type SearchItem,
} from '@joutio/client/game'
import { titleLabel } from '@joutio/client/topics'
import { useNavigation } from 'expo-router'
import { useEffect, useState, type ReactNode } from 'react'
import { ScrollView, View } from 'react-native'
import {
  BottomActions,
  Button,
  EmptyState,
  LightningIcon,
  ListGroup,
  PlayerRow,
  RandomTopicRow,
  Screen,
  SectionHeader,
  SeekerCard,
  SwipeDeck,
  SwipeDeckSkeleton,
  Text,
  toast,
  tokens,
  TopicRow,
  useToastSuppression,
  WarningCircleIcon,
  WifiSlashIcon,
} from '@/design-system'
import { useVersusTransition } from '@/features/duel/lib/versus-transition'
import { formatNumber } from '@/features/topic/lib/format'
import { TopicPickerSheet } from '@/features/topics/components/topic-picker-sheet'
import { errorText, toastError } from '@/lib/errors'
import { currentLanguage, useT } from '@/lib/i18n'
import { useServerClock } from '@/lib/realtime/server-clock'
import { useOnline } from '@/shared/hooks/use-online'
import { router } from '@/shared/navigation/router'
import { playerAvatar } from '@/shared/utils/avatar'
import { tierOf } from '@/shared/utils/tier'
import { useStartMatchmaking } from '../hooks/use-play'
import { MatchmakingStage } from './matchmaking-stage'

/** La carte d'un joueur qui cherche. */
function Seeker({ search, secondsLeft }: { search: SearchItem; secondsLeft: number }) {
  const language = currentLanguage()
  const { topic, player: seeker } = search
  const { player, rating, country } = seeker
  const winRate = winRateOf(search)
  const card = {
    name: player.pseudonym,
    src: playerAvatar(player),
    tier: tierOf(rating ?? 0),
    rating: rating ?? 0,
    country: country ? `${countryFlag(country)} ${countryName(country, language)}` : undefined,
    title: search.title ? titleLabel(search.title, language) : undefined,
    wins: winRate === null ? '–' : new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 0 }).format(winRate),
    games: formatNumber(search.duels),
    stake: search.ratingToWin,
    seconds: secondsLeft,
    total: searchSecondsOf(search) ?? undefined,
  }
  return topic ? (
    <SeekerCard
      {...card}
      topic={topic.name}
      category={topic.category}
      banner={topic.bannerUrl ?? undefined}
      pictogram={topic.pictogramUrl ?? undefined}
      official={topic.official}
    />
  ) : (
    <SeekerCard {...card} />
  )
}

/** La pile finie : plus de carte, la page elle-même. Ce qui se passe, puis de quoi continuer tout de suite. */
function AfterDeck({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ gap: tokens.space[5], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[6] }}
    >
      <View style={{ gap: tokens.space[2] }}>
        <SectionHeader title={title} />
        <Text variant="callout" color="muted">
          {description}
        </Text>
      </View>
      <ListGroup surface="surface">{children}</ListGroup>
    </ScrollView>
  )
}

type Found = { roomId: string; search: SearchItem }

/** Le joueur choisi, avant le face-à-face : la partie s'annule encore. Au hasard, le sujet est celui que le salon a tiré. */
function FoundMatch({ roomId, search, onCancelled }: Found & { onCancelled: () => void }) {
  const t = useT()
  useToastSuppression()
  const navigation = useNavigation()
  // Comme pendant une recherche : on annule la partie par son bouton, pas en quittant l'écran d'un geste.
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: false })
    return () => navigation.setOptions({ gestureEnabled: true })
  }, [navigation])
  const room = useRoomScreen(roomId)
  const startFromRoom = useVersusTransition((versus) => versus.startFromRoom)
  const cancel = useCancelRoom()
  return (
    <MatchmakingStage
      found
      topic={search.topic ?? room.data?.topic ?? null}
      opponent={search.player}
      cancelling={cancel.isPending || cancel.isSuccess}
      onCancelMatch={() => cancel.mutate({ path: { roomId } }, { onSuccess: onCancelled, onError: (error) => toastError(error, t('mm.cancelMatchFailed')) })}
      onSettled={() => startFromRoom(roomId, { replace: true })}
    />
  )
}

/**
 * Jouer (`jouer.md`, lab `jouer.tsx`), ouvert par l'éclair de la barre : les joueurs qui cherchent en ce moment, en cartes à
 * glisser ; à défaut, sa propre recherche. Choisir un joueur ouvre son salon : l'adversaire trouvé, puis le face-à-face.
 */
export function QuickMatchScreen() {
  const t = useT()
  useServerClock()
  const online = useOnline()
  const offline = useConnectionStatus() === 'offline' || !online
  const screen = useSearchesScreen()
  const launch = useStartMatchmaking()
  const [found, setFound] = useState<Found | null>(null)
  const [picking, setPicking] = useState(false)
  const deck = useSeekerDeck(screen.data?.searches ?? [], {
    onFound: (roomId, search) => setFound({ roomId, search }),
    onRefused: (error, search) => {
      const refusal = searchRefusalOf(error.type)
      if (refusal) toast.info(t(refusal === 'TAKEN' ? 'quickMatch.taken' : 'quickMatch.over', { name: search.player.player.pseudonym }))
      else toastError(error, t('play.matchmakingError'))
    },
  })

  if (found) return <FoundMatch {...found} onCancelled={() => setFound(null)} />

  const failed = offline || (screen.isError && !screen.data)
  // Le choix est parti sans carte dessous : la pile attend sa réponse.
  const loading = !failed && (screen.isPending || (deck.choosing && deck.cards.length === 0))
  const count = failed ? 0 : deck.searching.length
  const search = (topicId: string | null) => launch.mutate(topicId, { intro: true, onSuccess: () => setPicking(false) })

  const actions = () => {
    if (!failed && (loading || deck.cards.length > 0))
      return (
        <View style={{ flexDirection: 'row', gap: tokens.space[3] }}>
          <Button style={{ flex: 1 }} variant="gray" tone="neutral" disabled={loading || deck.choosing} onPress={() => deck.leave('left')}>
            {t('quickMatch.pass')}
          </Button>
          <Button style={{ flex: 1 }} icon={LightningIcon} disabled={loading} loading={deck.choosing} onPress={() => deck.leave('right')}>
            {t('quickMatch.play')}
          </Button>
        </View>
      )
    if (count > 0)
      return (
        <View style={{ flexDirection: 'row', gap: tokens.space[3] }}>
          <Button style={{ flex: 2 }} variant="gray" tone="neutral" onPress={() => deck.review()}>
            {t('quickMatch.review')}
          </Button>
          {/* Sans icône : à deux sur la ligne, le libellé prend toute la largeur d'un petit écran. */}
          <Button style={{ flex: 3 }} onPress={() => setPicking(true)}>
            {t('quickMatch.launch')}
          </Button>
        </View>
      )
    return (
      <Button full icon={LightningIcon} disabled={offline} onPress={() => setPicking(true)}>
        {t('quickMatch.launch')}
      </Button>
    )
  }

  const content = () => {
    if (offline) return <EmptyState icon={WifiSlashIcon} title={t('quickMatch.offlineTitle')} description={t('quickMatch.offlineText')} />
    if (failed)
      return (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('quickMatch.errorTitle')}
          description={errorText(screen.error)}
          action={
            <Button loading={screen.isRefetching} onPress={() => void screen.refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      )
    if (loading) return <SwipeDeckSkeleton style={{ flex: 1 }} />
    if (deck.cards.length > 0)
      return (
        // Un seul choix à la fois : la carte suivante se voit, mais ne se glisse pas avant la réponse.
        <View style={{ flex: 1 }} pointerEvents={deck.choosing ? 'none' : 'auto'}>
          <SwipeDeck
            style={{ flex: 1 }}
            cards={deck.cards.map((card) => ({ key: card.search.matchmakingId, content: <Seeker {...card} /> }))}
            labels={{ left: t('quickMatch.pass'), right: t('quickMatch.play') }}
            exit={deck.exit}
            onRelease={deck.onRelease}
            onExited={deck.onExited}
          />
        </View>
      )
    if (count > 0)
      return (
        <AfterDeck title={t('quickMatch.seenTitle')} description={t('quickMatch.seenText')}>
          {deck.searching.map(({ search: seen, secondsLeft }, index) => (
            // Toucher la ligne remet sa carte dans la pile.
            <PlayerRow
              key={seen.matchmakingId}
              name={seen.player.player.pseudonym}
              premium={seen.player.player.premium}
              src={playerAvatar(seen.player.player)}
              tier={tierOf(seen.player.rating ?? 0)}
              sub={seen.topic?.name ?? t('ds.randomTopic')}
              trail={t('ds.seconds', { value: secondsLeft })}
              last={index === count - 1}
              onPress={() => deck.review(seen.matchmakingId)}
            />
          ))}
        </AfterDeck>
      )
    const topics = screen.data?.topics ?? []
    return (
      <AfterDeck title={t('quickMatch.emptyTitle')} description={t('quickMatch.emptyText')}>
        <RandomTopicRow last={topics.length === 0} disabled={launch.isPending} onPress={() => search(null)} />
        {topics.map((topic, index) => (
          <TopicRow
            key={topic.topicId}
            title={topic.name}
            official={topic.official}
            category={topic.category}
            pictogram={topic.pictogramUrl ?? undefined}
            image={topic.bannerUrl ?? undefined}
            last={index === topics.length - 1}
            disabled={launch.isPending}
            onPress={() => search(topic.topicId)}
          />
        ))}
      </AfterDeck>
    )
  }

  return (
    <Screen
      scroll={false}
      compact
      title={t('quickMatch.title')}
      subtitle={count > 0 ? t(count > 1 ? 'quickMatch.many' : 'quickMatch.one', { count }) : undefined}
      back={t('nav.home')}
      onBack={() => router.back()}
      bottomBar={<BottomActions>{actions()}</BottomActions>}
      overlay={
        <TopicPickerSheet
          open={picking}
          onClose={() => setPicking(false)}
          title={t('quickMatch.launch')}
          subtitle={t('quickMatch.launchText')}
          busy={launch.isPending}
          onPick={(topic) => search(topic.topicId)}
          onRandom={() => search(null)}
        />
      }
    >
      {content()}
    </Screen>
  )
}
