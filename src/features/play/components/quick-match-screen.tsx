import { useConnectionStatus } from '@joutio/client/core'
import { searchRefusalOf, searchSecondsOf, useSearchesScreen, useSeekerDeck, waitingPlayersOf, type WaitingPlayer } from '@joutio/client/game'
import { useNavigation } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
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
  SwipeDeck,
  SwipeDeckSkeleton,
  Switch,
  Text,
  toast,
  tokens,
  TopicRow,
  useTheme,
  WarningCircleIcon,
  WifiSlashIcon,
} from '@/design-system'
import { PlayerSeekerCard, useMyQuickMatch } from '@/features/quick-match'
import { TopicPickerSheet } from '@/features/topics/components/topic-picker-sheet'
import { errorText, toastError } from '@/lib/errors'
import { useT, type MessageKey } from '@/lib/i18n'
import { useServerClock } from '@/lib/realtime/server-clock'
import { useOnline } from '@/shared/hooks/use-online'
import { router } from '@/shared/navigation/router'
import { playerAvatar } from '@/shared/utils/avatar'
import { tierOf } from '@/shared/utils/tier'
import { FoundMatch } from './found-match'

type Found = { roomId: string; player: WaitingPlayer }

/** Le joueur choisi. Comme pendant une recherche : on annule la partie par son bouton, pas en quittant l'écran d'un geste. */
function Chosen({ roomId, player, onCancelled }: Found & { onCancelled: () => void }) {
  const navigation = useNavigation()
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: false })
    return () => navigation.setOptions({ gestureEnabled: true })
  }, [navigation])
  return <FoundMatch roomId={roomId} opponent={player.seeker.player} topic={player.topic} replace onCancelled={onCancelled} />
}

/** Ce que je suis, et combien attendent avec moi. */
function statusOf(ready: boolean, others: number): MessageKey {
  if (others === 0) return ready ? 'quickMatch.readyAlone' : 'quickMatch.notReady'
  if (ready) return others === 1 ? 'quickMatch.readyOne' : 'quickMatch.readyMany'
  return others === 1 ? 'quickMatch.one' : 'quickMatch.many'
}

/**
 * Jouer (`jouer.md`, lab `jouer.tsx`), ouvert par l'éclair de la barre : mon annonce en haut (mon sujet, et si je suis partant), puis ceux
 * qui attendent un adversaire, en cartes à glisser ; seul, ma propre carte. Choisir un joueur ouvre son salon : l'adversaire, puis le face-à-face.
 */
export function QuickMatchScreen() {
  const t = useT()
  const { colors, radius } = useTheme()
  useServerClock()
  const online = useOnline()
  const offline = useConnectionStatus() === 'offline' || !online
  const screen = useSearchesScreen()
  const mine = useMyQuickMatch()
  const [found, setFound] = useState<Found | null>(null)
  const [picking, setPicking] = useState(false)
  const players = useMemo(() => (screen.data ? waitingPlayersOf(screen.data) : []), [screen.data])
  const deck = useSeekerDeck(players, {
    onFound: (roomId, player) => setFound({ roomId, player }),
    onRefused: (error, { seeker }) => {
      const refusal = searchRefusalOf(error.type)
      if (refusal) toast.info(t(refusal === 'TAKEN' ? 'quickMatch.taken' : 'quickMatch.over', { name: seeker.player.player.pseudonym }))
      else toastError(error, t('play.matchmakingError'))
    },
  })

  if (found) return <Chosen {...found} onCancelled={() => setFound(null)} />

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
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ gap: tokens.space[5], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[6] }}
        >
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
                name={player.seeker.player.player.pseudonym}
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
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          gap: tokens.space[4],
          paddingHorizontal: tokens.space[5],
          paddingTop: tokens.space[3],
          paddingBottom: tokens.space[5],
        }}
      >
        {mine.card && (
          <View style={{ width: '100%', maxWidth: 392, flexShrink: 1, flexBasis: 432, opacity: mine.ready ? 1 : 0.4 }}>
            <PlayerSeekerCard seeker={mine.card} topic={mine.topic} />
          </View>
        )}
        <Text variant="callout" color="muted" align="center">
          {t(mine.ready ? 'quickMatch.mine' : 'quickMatch.mineOff')}
        </Text>
      </View>
    )
  }

  const row = { last: true, style: { flex: 1 }, onPress: () => setPicking(true) }
  return (
    <Screen
      scroll={false}
      compact
      title={t('quickMatch.title')}
      subtitle={loading || failed ? undefined : t(statusOf(mine.ready, others), { count: others })}
      back={t('nav.home')}
      onBack={() => router.back()}
      sticky={
        <View style={{ paddingHorizontal: tokens.space[5], paddingVertical: tokens.space[3] }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              overflow: 'hidden',
              paddingRight: tokens.space[5],
              borderRadius: radius.lg,
              backgroundColor: colors.surface,
            }}
          >
            {mine.topic ? (
              <TopicRow
                {...row}
                title={mine.topic.name}
                category={mine.topic.category}
                official={mine.topic.official}
                pictogram={mine.topic.pictogramUrl ?? undefined}
                image={mine.topic.bannerUrl ?? undefined}
                sub={t('quickMatch.topicText')}
              />
            ) : (
              <RandomTopicRow {...row} sub={t('quickMatch.randomText')} />
            )}
            <Switch checked={mine.ready} onChange={mine.setReady} loading={mine.pending} disabled={offline || !mine.known} label={t('quickMatch.ready')} />
          </View>
        </View>
      }
      bottomBar={buttons ? <BottomActions>{buttons}</BottomActions> : undefined}
      overlay={
        <TopicPickerSheet
          open={picking}
          onClose={() => setPicking(false)}
          title={t('quickMatch.pickTitle')}
          subtitle={t('quickMatch.pickText')}
          onPick={(topic) => {
            mine.setTopic(topic)
            setPicking(false)
          }}
          onRandom={() => {
            mine.setTopic(null)
            setPicking(false)
          }}
        />
      }
    >
      {content()}
    </Screen>
  )
}
