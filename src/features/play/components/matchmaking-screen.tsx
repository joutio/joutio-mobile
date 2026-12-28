import { countryName } from '@joutio/client/core/geo'
import {
  duelAbortOf,
  duelSidesOf,
  searchSecondsLeftOf,
  searchSecondsOf,
  useCancelRoom,
  useCreateMatchmaking,
  useCreateRoom,
  useMatchmakingScreen,
  useDuelScreen,
  useRoomScreen,
  useSearchStart,
} from '@joutio/client/game'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import Animated, { Easing, Keyframe } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Avatar,
  Button,
  CheckCircleIcon,
  CountdownButton,
  EmptyState,
  haptic,
  MatchmakingMap,
  Notice,
  PlayerName,
  RobotIcon,
  Text,
  tokens,
  TopicChip,
  TopBannerFrame,
  useScreenTopInset,
  useTheme,
  useToastSuppression,
  WarningCircleIcon,
} from '@/design-system'
import { BotLevelSheet, PlayerPickerSheet } from '@/features/topic/components/duel-sheet'
import { formatNumber } from '@/features/topic/lib/format'
import { currentLanguage, tierKey, useT } from '@/lib/i18n'
import { useServerClock } from '@/lib/realtime/server-clock'
import { useSessionUserId } from '@/features/auth'
import { router } from '@/shared/navigation/router'
import { playerAvatar } from '@/shared/utils/avatar'
import { tierOf } from '@/shared/utils/tier'
import { botRoomError, useAutoTrain, useBotDifficulty } from '../hooks/use-play'
import { useServerNow } from '../lib/countdown'
import { searchPlayers } from '../lib/search-players'
import { toastError } from '@/lib/errors'
import { useRevealSearch, useSearchTransition } from '../lib/search-transition'
import { useVersusTransition } from '@/features/duel/lib/versus-transition'

/** Position de l'adversaire trouvé : la salle n'expose pas de coordonnées, la carte se pose sur l'Europe. */
const FOUND_AT = { lon: 2.35, lat: 46.6 }
/** Carte de l'adversaire trouvé avant le face-à-face : le temps de la lire, et d'annuler la partie. */
const FOUND_MS = 3000

/*
 * Adversaire trouvé (`jo-found-lift`, `jo-found-fade` du lab) : sa carte monte en fondu à la place de la pilule de
 * recherche, et la pastille du sujet glisse avec elle. 48 : l'écart de hauteur entre la carte et la pilule.
 */
const FOUND_EASING = Easing.bezier(...tokens.motion.shutter.easing.points)
const FOUND_LIFT = new Keyframe({ 0: { transform: [{ translateY: 48 }] }, 100: { transform: [{ translateY: 0 }], easing: FOUND_EASING } }).duration(
  tokens.motion.exit.duration,
)
const FOUND_CARD = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 48 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }], easing: FOUND_EASING },
}).duration(tokens.motion.exit.duration)
/** Annonce de l'entraînement automatique avant son lancement : le temps de la lire, et de l'annuler. */
const AUTO_TRAINING_MS = 4000

/** Pastille « Partie classée », seule en haut : toutes les actions sont en bas, à portée de pouce. */
function Chrome() {
  const t = useT()
  const { colors, radius } = useTheme()
  const screenTop = useScreenTopInset()
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: screenTop + tokens.space[4], alignItems: 'center' }}>
      <View style={{ paddingHorizontal: tokens.space[4], paddingVertical: tokens.space[2], borderRadius: radius.full, backgroundColor: colors.glass }}>
        <Text variant="caption" weight="600" color="muted">
          {t('mm.ranked')}
        </Text>
      </View>
    </View>
  )
}

/**
 * Recherche d'adversaire (`matchmaking.md`) : plein écran, carte en fond. L'écran vient du serveur
 * (`useMatchmakingScreen`) ; la recherche démarre une fois l'écran montré (`useSearchStart`) et quitter l'écran
 * l'annule. Le décompte suit l'échéance serveur (`deadlineAt`). À l'expiration, le serveur ne bascule
 * jamais seul vers un bot : l'entraînement automatique (réglage du joueur) ou les choix.
 */
export function MatchmakingScreen() {
  const t = useT()
  useToastSuppression()
  useServerClock()
  const { matchmakingId } = useLocalSearchParams<{ matchmakingId: string }>()
  const { colors, radius } = useTheme()
  const insets = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const search = useMatchmakingScreen(matchmakingId)
  const { data: screen, isError } = search
  useRevealSearch(screen !== undefined || isError)
  const status = screen?.state.status ?? 'PREPARING'
  // Volets « Défier le monde » rouverts (ou jamais fermés) : la recherche peut démarrer.
  const shown = useSearchTransition((state) => !state.running)
  const start = useSearchStart(matchmakingId, search, { shown })
  const roomId = screen?.state.roomId ?? null
  const topic = screen?.topic
  const now = useServerNow(250)
  const seconds = screen ? searchSecondsLeftOf(screen.state, now) : null
  const duration = screen ? searchSecondsOf(screen.state) : null
  const autoTrain = useAutoTrain()
  const [players] = useState(searchPlayers)
  const training = useTrainingAfterSearch()
  const restart = useCreateMatchmaking()
  const [pickerOpen, setPickerOpen] = useState(false)
  const [levelOpen, setLevelOpen] = useState(false)

  const opponent = screen?.opponent ?? null
  const opponentName = opponent?.player.pseudonym ?? t('topic.opponent')
  const opponentTier = opponent?.rating == null ? undefined : tierOf(opponent.rating)
  const opponentMeta = [
    opponentTier ? t(tierKey(opponentTier)) : undefined,
    opponent?.rating == null ? undefined : formatNumber(opponent.rating),
    opponent?.country ? countryName(opponent.country, currentLanguage()) : undefined,
  ]
    .filter(Boolean)
    .join(' · ')

  // La carte file vers l'adversaire : il est présenté à l'arrivée. Pendant le trajet, le décompte reste où il en était.
  const [arrivedFor, setArrivedFor] = useState<string | null>(null)
  const presented = status === 'COMPLETED' && arrivedFor === matchmakingId
  // Le temps pour annuler part une fois l'épingle posée.
  const [pinnedFor, setPinnedFor] = useState<string | null>(null)
  const settled = presented && pinnedFor === matchmakingId
  const [lastSeconds, setLastSeconds] = useState<number | null>(null)
  if (status !== 'COMPLETED' && seconds !== lastSeconds) setLastSeconds(seconds)
  const shownSeconds = status === 'COMPLETED' ? lastSeconds : seconds

  // Adversaire présenté : un temps sur sa carte, puis le face-à-face, qui se ferme sur elle. La partie annulée, il ne vient pas.
  const startFromRoom = useVersusTransition((versus) => versus.startFromRoom)
  const cancelRoom = useCancelRoom()
  const cancelling = cancelRoom.isPending || cancelRoom.isSuccess
  useEffect(() => {
    if (presented) haptic('light')
  }, [presented])
  useEffect(() => {
    if (!settled || !roomId || cancelling) return
    const timer = setTimeout(() => startFromRoom(roomId, { replace: true }), FOUND_MS)
    return () => clearTimeout(timer)
  }, [settled, roomId, cancelling, startFromRoom])
  const cancelMatch = () => {
    if (roomId) cancelRoom.mutate({ path: { roomId } }, { onSuccess: () => router.back(), onError: (error) => toastError(error, t('mm.cancelMatchFailed')) })
  }

  // Expirée, réglage activé : l'entraînement démarre seul, après son annonce.
  const train = useRef(training.start)
  useEffect(() => {
    train.current = training.start
  })
  const topicId = topic?.topicId
  useEffect(() => {
    if (status !== 'EXPIRED' || !autoTrain.enabled || !topicId) return
    const timer = setTimeout(() => train.current(topicId), AUTO_TRAINING_MS)
    return () => clearTimeout(timer)
  }, [status, autoTrain.enabled, topicId])

  const retry = (topicId: string) =>
    restart.mutate(
      { body: { topicId } },
      {
        onSuccess: (next) => router.replace({ pathname: '/matchmaking/[matchmakingId]', params: { matchmakingId: next.matchmakingId } }),
        onError: (error) => toastError(error, t('mobile.play.searchRestartFailed')),
      },
    )

  const bottom = { position: 'absolute' as const, left: tokens.space[5], right: tokens.space[5], bottom: insets.bottom + tokens.space[5] }
  const found = status === 'COMPLETED'
  const failure = status === 'PREPARING' ? start.failure : null
  const searching = (status === 'PREPARING' && !failure) || status === 'SEARCHING'
  // Ticket disparu : « Réessayer » en crée un autre ; sujet retiré : il n'y a plus rien à réessayer.
  const retrying = failure === 'GONE' ? restart.isPending : start.retrying
  const again = () => (failure === 'GONE' && topic ? retry(topic.topicId) : start.retry())

  return (
    <TopBannerFrame style={{ backgroundColor: colors.bg }}>
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <MatchmakingMap
          width={width}
          height={height}
          state={found ? 'found' : 'search'}
          // L'entraînement automatique garde les joueurs qui apparaissent (2026-11-15), comme la recherche.
          pins={searching || found || (status === 'EXPIRED' && autoTrain.enabled) ? players : []}
          opponent={found ? { name: opponentName, src: playerAvatar(opponent?.player), ...FOUND_AT, label: opponent?.player.pseudonym } : undefined}
          onArrive={() => setArrivedFor(matchmakingId)}
          onPinned={() => setPinnedFor(matchmakingId)}
        />
        {!presented && <Chrome />}

        {(searching || found) && (
          // Même hauteur que l'entraînement automatique (2026-11-15) : le bouton Annuler au même endroit.
          <View style={[bottom, { bottom: insets.bottom + tokens.space[8], alignItems: 'center', gap: tokens.space[4] }]}>
            {topic && (
              <Animated.View key={presented ? 'found' : 'search'} entering={presented ? FOUND_LIFT : undefined}>
                <TopicChip topic={topic.name} category={topic.category} />
              </Animated.View>
            )}
            {presented ? (
              <>
                <Animated.View
                  entering={FOUND_CARD}
                  style={{
                    alignSelf: 'stretch',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: tokens.space[5],
                    padding: tokens.space[5],
                    borderRadius: radius.lg,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.surface,
                  }}
                >
                  <Avatar name={opponentName} src={playerAvatar(opponent?.player)} tier={opponentTier} size="lg" decorative />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text variant="caption" weight="600" color="correct">
                      {t('mm.found')}
                    </Text>
                    <PlayerName name={opponentName} premium={opponent?.player.premium ?? false} />
                    <Text variant="caption" color="muted" numberOfLines={1}>
                      {opponentMeta}
                    </Text>
                  </View>
                  <CheckCircleIcon size={30} weight="fill" color={colors.correct} />
                </Animated.View>
                <View style={{ zIndex: 1, alignSelf: 'stretch', borderRadius: radius.sm, backgroundColor: colors.bg }}>
                  <CountdownButton
                    countdown={FOUND_MS}
                    running={settled}
                    full
                    size="L"
                    variant="tinted"
                    tone="destructive"
                    loading={cancelling}
                    onPress={cancelMatch}
                  >
                    {t('mm.cancelMatch')}
                  </CountdownButton>
                </View>
              </>
            ) : (
              <>
                <View
                  accessible
                  accessibilityRole="timer"
                  accessibilityLabel={shownSeconds === null ? t('mm.preparing') : t('mm.searchingA11y', { seconds: shownSeconds })}
                  style={{
                    height: 46,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: tokens.space[4],
                    paddingHorizontal: tokens.space[5],
                    borderRadius: radius.full,
                    backgroundColor: colors.accent,
                  }}
                >
                  <Text variant="callout" weight="600" color="onAccent">
                    {t(shownSeconds === null ? 'mm.preparing' : 'mm.searching')}
                  </Text>
                  {shownSeconds !== null && (
                    <Text variant="callout" weight="600" mono color="onAccent">
                      {shownSeconds} s
                    </Text>
                  )}
                </View>
                {/* Les deux boutons Annuler : au-dessus de la carte qui monte, et opaque : elle passe dessous sans gêner l'appui. */}
                {/* Adversaire déjà apparié, carte encore en route : annuler, c'est annuler la partie. */}
                <View style={{ zIndex: 1, alignSelf: 'stretch', borderRadius: radius.sm, backgroundColor: colors.bg }}>
                  <Button full size="L" variant="tinted" tone="destructive" loading={found && cancelling} onPress={found ? cancelMatch : () => router.back()}>
                    {t('mm.cancel')}
                  </Button>
                </View>
              </>
            )}
          </View>
        )}

        {status === 'EXPIRED' && autoTrain.enabled && (
          // Plus haut et plus espacé (2026-11-15) : « Annuler l'entraînement » à portée de pouce, loin du bord.
          <View style={[bottom, { bottom: insets.bottom + tokens.space[8], gap: tokens.space[6] }]}>
            <Notice tone="training" title={t('mm.autoTitle')} message={t('mm.autoText')} />
            <CountdownButton countdown={AUTO_TRAINING_MS} full size="L" variant="tinted" tone="destructive" onPress={() => router.back()}>
              {t('mm.cancelTraining')}
            </CountdownButton>
          </View>
        )}

        {failure && (
          <View
            style={[
              bottom,
              {
                borderRadius: radius.xl,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surface,
              },
            ]}
          >
            <EmptyState
              style={{ paddingVertical: tokens.space[6] }}
              icon={WarningCircleIcon}
              title={t('mm.startFailed')}
              description={failure === 'WITHDRAWN' ? t('mm.withdrawnText', { topic: topic?.name ?? '' }) : t('mm.startFailedText')}
              action={
                <View style={{ alignSelf: 'stretch', gap: tokens.space[3] }}>
                  {failure !== 'WITHDRAWN' && (
                    <Button full size="L" loading={retrying} onPress={again}>
                      {t('common.retry')}
                    </Button>
                  )}
                  <Button full variant="plain" tone="neutral" disabled={retrying} onPress={() => router.back()}>
                    {t('play.close')}
                  </Button>
                </View>
              }
            />
          </View>
        )}

        {status === 'EXPIRED' && !autoTrain.enabled && (
          <View
            style={[
              bottom,
              {
                borderRadius: radius.xl,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surface,
              },
            ]}
          >
            <EmptyState
              style={{ paddingVertical: tokens.space[6] }}
              icon={RobotIcon}
              title={t('mm.noneTitle')}
              description={t('mm.noneText', { topic: topic?.name ?? '', seconds: duration ?? 0 })}
              action={
                <View style={{ alignSelf: 'stretch', gap: tokens.space[3] }}>
                  <Button full size="L" icon={RobotIcon} loading={training.isPending} disabled={!topic} onPress={() => setLevelOpen(true)}>
                    {t('mm.train')}
                  </Button>
                  <Button
                    full
                    variant="tinted"
                    loading={restart.isPending || restart.isSuccess}
                    disabled={!topic}
                    onPress={() => topic && retry(topic.topicId)}
                  >
                    {t('mm.retry')}
                  </Button>
                  <Button full variant="gray" tone="neutral" onPress={() => setPickerOpen(true)}>
                    {t('mm.friend')}
                  </Button>
                  <Button full variant="plain" tone="neutral" onPress={() => router.back()}>
                    {t('play.close')}
                  </Button>
                </View>
              }
            />
          </View>
        )}

        {topic && (
          <BotLevelSheet
            open={levelOpen}
            onClose={() => setLevelOpen(false)}
            topicName={topic.name}
            onStart={() => {
              setLevelOpen(false)
              training.start(topic.topicId)
            }}
          />
        )}

        {topic && (
          <PlayerPickerSheet
            open={pickerOpen}
            onClose={() => setPickerOpen(false)}
            topic={topic}
            onSent={() => {
              setPickerOpen(false)
              router.back()
            }}
          />
        )}
      </View>
    </TopBannerFrame>
  )
}

/**
 * Le duel n'aura pas lieu (adversaire parti, partie annulée, préparation en échec) : la raison, puis relancer, sans
 * repasser par le salon.
 */
export function AbortedDuelScreen() {
  const t = useT()
  useToastSuppression()
  const { roomId } = useLocalSearchParams<{ roomId: string }>()
  const { colors, radius } = useTheme()
  const insets = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const playerId = useSessionUserId() ?? ''
  const { data: room, isError } = useRoomScreen(roomId)
  const restart = useCreateMatchmaking()
  const training = useTrainingAfterSearch()
  const [levelOpen, setLevelOpen] = useState(false)
  // Partie créée puis annulée : c'est elle qui dit pourquoi.
  const gameId = room?.state.gameId ?? null
  const duel = useDuelScreen(gameId)
  const reason = (room && (!gameId || duel.data || duel.isError)) || isError ? duelAbortOf(room?.state, duel.data?.state) : null
  const topic = room?.topic
  const opponent = room ? duelSidesOf(room, playerId)?.opponent : null
  const content =
    reason &&
    {
      ABSENT: { title: t('mm.abortAbsent', { name: opponent?.player.pseudonym ?? t('topic.opponent') }), description: t('mm.abortAbsentText') },
      CANCELLED: { title: t('mm.abortCancelled'), description: t('mm.abortCancelledText') },
      UNAVAILABLE: { title: t('mm.abortFailed'), description: t('mm.withdrawnText', { topic: topic?.name ?? '' }) },
      FAILED: { title: t('mm.abortFailed'), description: t('mm.abortFailedText') },
    }[reason]
  // Sujet indisponible : rejouer dessus échouerait encore.
  const again = reason === 'UNAVAILABLE' ? undefined : topic
  const relaunch = (topicId: string) =>
    restart.mutate(
      { body: { topicId } },
      {
        onSuccess: (next) => router.replace({ pathname: '/matchmaking/[matchmakingId]', params: { matchmakingId: next.matchmakingId } }),
        onError: (error) => toastError(error, t('play.matchmakingError')),
      },
    )

  return (
    <TopBannerFrame style={{ backgroundColor: colors.bg }}>
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <MatchmakingMap width={width} height={height} />
        <Chrome />
        {content && (
          <View
            style={{
              position: 'absolute',
              left: tokens.space[5],
              right: tokens.space[5],
              bottom: insets.bottom + tokens.space[5],
              borderRadius: radius.xl,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surface,
            }}
          >
            <EmptyState
              style={{ paddingVertical: tokens.space[6] }}
              icon={WarningCircleIcon}
              {...content}
              action={
                <View style={{ alignSelf: 'stretch', gap: tokens.space[3] }}>
                  {again && (
                    <>
                      <Button full size="L" loading={restart.isPending || restart.isSuccess} onPress={() => relaunch(again.topicId)}>
                        {t('mm.retry')}
                      </Button>
                      <Button full variant="tinted" icon={RobotIcon} loading={training.isPending} onPress={() => setLevelOpen(true)}>
                        {t('mm.train')}
                      </Button>
                    </>
                  )}
                  <Button full variant="plain" tone="neutral" onPress={() => router.back()}>
                    {t('play.close')}
                  </Button>
                </View>
              }
            />
          </View>
        )}
        {again && (
          <BotLevelSheet
            open={levelOpen}
            onClose={() => setLevelOpen(false)}
            topicName={again.name}
            onStart={() => {
              setLevelOpen(false)
              training.start(again.topicId)
            }}
          />
        )}
      </View>
    </TopBannerFrame>
  )
}

/**
 * Entraînement après une recherche vaine : le salon bot, puis le duel à la place de la recherche. Écran quitté
 * entre-temps (« Annuler l'entraînement ») : le salon créé trop tard est fermé.
 */
function useTrainingAfterSearch() {
  const startFromRoom = useVersusTransition((versus) => versus.startFromRoom)
  const create = useCreateRoom()
  const cancel = useCancelRoom()
  const difficulty = useBotDifficulty((state) => state.difficulty)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  return {
    isPending: create.isPending || create.isSuccess,
    // `mutateAsync` : les rappels de `mutate` ne sont pas joués une fois l'écran quitté.
    start: (topicId: string) =>
      void create.mutateAsync({ body: { topicId, type: 'BOT', difficulty } }).then(({ roomId }) => {
        if (mounted.current) startFromRoom(roomId, { replace: true })
        else cancel.mutate({ path: { roomId } })
      }, botRoomError),
  }
}
