import { useConnectionStatus } from '@joutio/client/core'
import { searchRefusalOf, searchSecondsOf, useSearchesScreen, useSeekerDeck, waitingPlayersOf } from '@joutio/client/game'
import { presentText, useQuickMatchPresence, type QuickMatchFound } from '@joutio/client/home'
import { onlinePlayers, playerName, presenceSub, useSocialScreen, type PlayerCard } from '@joutio/client/player'
import { useNavigation } from 'expo-router'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ScrollView, View } from 'react-native'
import {
  BottomActions,
  Button,
  EmptyState,
  LightningIcon,
  LinkIcon,
  ListGroup,
  PlayerRow,
  Screen,
  SectionHeader,
  SwipeDeck,
  SwipeDeckSkeleton,
  Text,
  toast,
  tokens,
  useTheme,
  WarningCircleIcon,
  WifiSlashIcon,
} from '@/design-system'
import { PlayerSeekerCard, QuickPlayControls, useMyQuickMatch } from '@/features/quick-match'
import { ChallengePlayerSheet } from '@/features/social/components/challenge-player-sheet'
import { TopicPickerSheet } from '@/features/topics/components/topic-picker-sheet'
import { errorText, toastError } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import { useServerClock } from '@/lib/realtime/server-clock'
import { onTouch } from '@/lib/touches'
import { useOnline } from '@/shared/hooks/use-online'
import { router } from '@/shared/navigation/router'
import { playerAvatar } from '@/shared/utils/avatar'
import { tierOf } from '@/shared/utils/tier'
import { useCreatePrivateRoom } from '../hooks/use-play'
import { FoundMatch } from './found-match'

/** Abonnements en ligne montrés quand personne n'est là : les premiers, Social a les autres. */
const FRIENDS_SHOWN = 3

/** L'adversaire ; `chosen` : c'est lui qui a choisi le joueur. */
type Found = QuickMatchFound & { chosen: boolean }

/** L'adversaire trouvé. Comme pendant une recherche : on annule la partie par son bouton, pas en quittant l'écran d'un geste. */
function Opponent({ roomId, topic, opponent, chosen, onCancelled }: Found & { onCancelled: () => void }) {
  const t = useT()
  const navigation = useNavigation()
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: false })
    return () => navigation.setOptions({ gestureEnabled: true })
  }, [navigation])
  return (
    <FoundMatch
      roomId={roomId}
      opponent={opponent}
      topic={topic}
      announce={chosen ? t('quickMatch.chosen', { name: playerName(opponent.player, t) }) : undefined}
      replace
      onCancelled={onCancelled}
    />
  )
}

/** Personne n'est là : un ami n'a pas besoin de compte pour répondre, l'invitation passe avant le reste ; puis les abonnements en ligne, à défier. */
function Alone() {
  const t = useT()
  const { colors, radius } = useTheme()
  const following = useSocialScreen('FOLLOWING').data?.pages[0]?.players.content
  const friends = onlinePlayers(following ?? [], FRIENDS_SHOWN)
  const room = useCreatePrivateRoom()
  const [inviting, setInviting] = useState(false)
  const [challenged, setChallenged] = useState<PlayerCard | null>(null)
  return (
    <>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={PAGE}>
        <View style={{ gap: tokens.space[5], padding: tokens.space[5], borderRadius: radius.lg, backgroundColor: colors.surface }}>
          <View style={{ gap: tokens.space[2] }}>
            <Text variant="title2" accessibilityRole="header">
              {t('quickMatch.inviteTitle')}
            </Text>
            <Text variant="callout" color="muted">
              {t('quickMatch.inviteText')}
            </Text>
          </View>
          <Button full icon={LinkIcon} onPress={() => setInviting(true)}>
            {t('quickMatch.invite')}
          </Button>
        </View>
        {friends.length > 0 && (
          <View style={{ gap: tokens.space[3], paddingTop: tokens.space[3] }}>
            <SectionHeader title={t('quickMatch.friends')} />
            <ListGroup surface="surface">
              {friends.map((friend, index) => {
                const { player } = friend
                const challenge = () => setChallenged(player)
                return (
                  <PlayerRow
                    key={player.playerId}
                    name={playerName(player, t)}
                    premium={player.premium}
                    src={playerAvatar(player)}
                    presence="online"
                    sub={presenceSub(friend, t)}
                    cta={{ label: t('player.challenge'), onPress: challenge }}
                    onPress={challenge}
                    last={index === friends.length - 1}
                  />
                )
              })}
            </ListGroup>
          </View>
        )}
      </ScrollView>
      <TopicPickerSheet
        open={inviting}
        onClose={() => setInviting(false)}
        title={t('challenges.createRoom')}
        busy={room.isPending}
        onPick={(topic) => room.mutate(topic.topicId, { onSuccess: () => setInviting(false), onLeave: () => setInviting(false) })}
      />
      <ChallengePlayerSheet player={challenged} onClose={() => setChallenged(null)} />
    </>
  )
}

const PAGE = { gap: tokens.space[5], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[6] } as const

/**
 * Jouer (`jouer.md`, lab `jouer.tsx`), ouvert par l'éclair de la barre, un lieu de rencontre : qui l'ouvre voit les autres et en est vu, qui
 * en sort ne l'est plus. Les joueurs en cartes à glisser ; personne, de quoi en faire venir. Choisir un joueur, ou être choisi, ouvre le
 * salon : l'adversaire, puis le face-à-face.
 */
export function QuickMatchScreen() {
  const t = useT()
  useServerClock()
  const online = useOnline()
  const offline = useConnectionStatus() === 'offline' || !online
  const screen = useSearchesScreen()
  const mine = useMyQuickMatch()
  const [found, setFound] = useState<Found | null>(null)
  const players = useMemo(() => (screen.data ? waitingPlayersOf(screen.data) : []), [screen.data])
  const deck = useSeekerDeck(players, {
    present: found === null,
    onFound: (roomId, { topic, seeker }) => setFound({ roomId, topic, opponent: seeker.player, chosen: false }),
    onRefused: (error, { seeker }) => {
      const refusal = searchRefusalOf(error.type)
      if (refusal) toast.info(t(refusal === 'TAKEN' ? 'quickMatch.taken' : 'quickMatch.over', { name: playerName(seeker.player.player, t) }))
      else toastError(error, t('play.matchmakingError'))
    },
  })

  useQuickMatchPresence({ present: found === null, onTouch, onFound: useCallback((match: QuickMatchFound) => setFound({ ...match, chosen: true }), []) })

  if (found) return <Opponent {...found} onCancelled={() => setFound(null)} />

  const failed = offline || (screen.isError && !screen.data)
  // Le choix est parti sans carte dessous : la pile attend sa réponse.
  const loading = !failed && (screen.isPending || !mine.known || (deck.choosing && deck.cards.length === 0))
  const others = failed ? 0 : deck.waiting.length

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
    return (
      others > 0 && (
        <Button full variant="gray" tone="neutral" onPress={() => deck.review()}>
          {t('quickMatch.review')}
        </Button>
      )
    )
  }
  const buttons = actions()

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
            cards={deck.cards.map(({ player, secondsLeft }) => ({
              key: player.key,
              content: <PlayerSeekerCard seeker={player.seeker} topic={player.topic} secondsLeft={secondsLeft} total={searchSecondsOf(player) ?? undefined} />,
            }))}
            labels={{ left: t('quickMatch.pass'), right: t('quickMatch.play') }}
            exit={deck.exit}
            onRelease={deck.onRelease}
            onExited={deck.onExited}
          />
        </View>
      )
    if (others > 0)
      return (
        // La pile finie : plus de carte, la page elle-même.
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={PAGE}>
          <View style={{ gap: tokens.space[2] }}>
            <SectionHeader title={t('quickMatch.seenTitle')} />
            <Text variant="callout" color="muted">
              {t('quickMatch.seenText')}
            </Text>
          </View>
          <ListGroup surface="surface">
            {deck.waiting.map(({ player, secondsLeft }, index) => (
              // Toucher la ligne remet sa carte dans la pile.
              <PlayerRow
                key={player.key}
                name={playerName(player.seeker.player.player, t)}
                premium={player.seeker.player.player.premium}
                src={playerAvatar(player.seeker.player.player)}
                tier={tierOf(player.seeker.player.rating ?? 0)}
                sub={player.topic?.name ?? t('ds.randomTopic')}
                trail={secondsLeft === null ? undefined : t('ds.seconds', { value: secondsLeft })}
                last={index === others - 1}
                onPress={() => deck.review(player.key)}
              />
            ))}
          </ListGroup>
        </ScrollView>
      )
    return <Alone />
  }

  return (
    <Screen
      scroll={false}
      compact
      title={t('quickMatch.title')}
      subtitle={loading || failed ? undefined : presentText(others, t)}
      back={t('nav.home')}
      onBack={() => router.back()}
      sticky={failed ? undefined : <QuickPlayControls mine={mine} />}
      bottomBar={buttons ? <BottomActions>{buttons}</BottomActions> : undefined}
    >
      {content()}
    </Screen>
  )
}
