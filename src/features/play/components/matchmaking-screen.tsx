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
  useSearchStop,
} from '@joutio/client/game'
import { playerName } from '@joutio/client/player'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { Button, EmptyState, MagnifyingGlassIcon, RobotIcon, Text, tokens, useTheme, useToastSuppression, WarningCircleIcon } from '@/design-system'
import { BotLevelSheet, PlayerPickerSheet } from '@/features/topic/components/duel-sheet'
import { useT } from '@/lib/i18n'
import { useServerClock } from '@/lib/realtime/server-clock'
import { useSessionUserId } from '@/features/auth'
import { router } from '@/shared/navigation/router'
import { botRoomError, useBotDifficulty } from '../hooks/use-play'
import { useServerNow } from '../lib/countdown'
import { MatchmakingStage, StagePanel } from './matchmaking-stage'
import { searchPlayers } from '../lib/search-players'
import { toastError } from '@/lib/errors'
import { useRevealSearch, useSearchTransition } from '../lib/search-transition'
import { useVersusTransition } from '@/features/duel/lib/versus-transition'

/**
 * Recherche d'adversaire (`matchmaking.md`) : plein écran, carte en fond. L'écran vient du serveur
 * (`useMatchmakingScreen`) ; la recherche démarre une fois l'écran montré (`useSearchStart`) et quitter l'écran
 * l'annule. Le décompte suit l'échéance serveur (`deadlineAt`). « S'entraîner » à tout
 * moment, par le choix du niveau ; rien ne part seul, et un adversaire trouvé referme la feuille.
 */
export function MatchmakingScreen() {
  const t = useT()
  useToastSuppression()
  useServerClock()
  const { matchmakingId } = useLocalSearchParams<{ matchmakingId: string }>()
  const { colors, radius } = useTheme()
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
  const [players] = useState(searchPlayers)
  const training = useTrainingInstead()
  const stop = useSearchStop(matchmakingId, search)
  const restart = useCreateMatchmaking()
  const [pickerOpen, setPickerOpen] = useState(false)
  const [levelOpen, setLevelOpen] = useState(false)

  // Pendant le trajet vers l'adversaire, ou le temps que l'entraînement se prépare, le décompte reste où il en était.
  const [lastSeconds, setLastSeconds] = useState<number | null>(null)
  const running = status === 'PREPARING' || status === 'SEARCHING'
  if (running && seconds !== lastSeconds) setLastSeconds(seconds)
  const shownSeconds = running ? seconds : lastSeconds
  // La feuille du niveau est ouverte par-dessus la recherche : un adversaire trouvé la referme.
  const found = status === 'COMPLETED'
  if (found && levelOpen) setLevelOpen(false)

  const startFromRoom = useVersusTransition((versus) => versus.startFromRoom)
  const cancelRoom = useCancelRoom()
  const cancelling = cancelRoom.isPending || cancelRoom.isSuccess
  const cancelMatch = () => {
    if (roomId) cancelRoom.mutate({ path: { roomId } }, { onSuccess: () => router.back(), onError: (error) => toastError(error, t('mm.cancelMatchFailed')) })
  }

  const retry = (topicId: string | null) =>
    restart.mutate(
      { body: { topicId } },
      {
        onSuccess: (next) => router.replace({ pathname: '/matchmaking/[matchmakingId]', params: { matchmakingId: next.matchmakingId } }),
        onError: (error) => toastError(error, t('mobile.play.searchRestartFailed')),
      },
    )

  const failure = status === 'PREPARING' ? start.failure : null
  // Recherche arrêtée pour s'entraîner : elle reste à l'écran jusqu'au face-à-face.
  const searching = (running && !failure) || (status === 'CANCELLED' && training.isPending)
  const scene = searching || found
  // Ticket disparu : « Réessayer » en crée un autre ; sujet retiré : il n'y a plus rien à réessayer.
  const retrying = failure === 'GONE' ? restart.isPending : start.retrying
  const again = () => (failure === 'GONE' && screen ? retry(topic?.topicId ?? null) : start.retry())

  return (
    <MatchmakingStage
      topic={scene ? topic : undefined}
      pins={scene ? players : undefined}
      found={found}
      opponent={screen?.opponent}
      cancelling={cancelling}
      onCancelMatch={cancelMatch}
      // Un temps sur la carte de l'adversaire, puis le face-à-face, qui se ferme sur elle.
      onSettled={() => roomId && startFromRoom(roomId, { replace: true })}
      searching={
        scene && (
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
            {/* Au-dessus de la carte qui monte, et opaques : elle passe dessous sans gêner l'appui. S'entraîner demande un sujet. */}
            {topic !== null && (
              <View style={{ zIndex: 1, alignSelf: 'stretch', borderRadius: radius.sm, backgroundColor: colors.bg }}>
                <Button
                  full
                  size="L"
                  variant="tinted"
                  icon={RobotIcon}
                  loading={training.isPending}
                  disabled={found || !topic}
                  onPress={() => setLevelOpen(true)}
                >
                  {t('play.modeTraining')}
                </Button>
              </View>
            )}
            {/* Adversaire déjà apparié, carte encore en route : annuler, c'est annuler la partie. */}
            <View style={{ zIndex: 1, alignSelf: 'stretch', borderRadius: radius.sm, backgroundColor: colors.bg }}>
              <Button full size="L" variant="tinted" tone="destructive" loading={found && cancelling} onPress={found ? cancelMatch : () => router.back()}>
                {t('mm.cancel')}
              </Button>
            </View>
          </>
        )
      }
    >
      {failure && (
        <StagePanel>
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
        </StagePanel>
      )}

      {!scene && !failure && (
        <StagePanel>
          <EmptyState
            style={{ paddingVertical: tokens.space[6] }}
            icon={topic ? RobotIcon : MagnifyingGlassIcon}
            title={t('mm.noneTitle')}
            description={topic ? t('mm.noneText', { topic: topic.name, seconds: duration ?? 0 }) : t('mm.noneRandomText', { seconds: duration ?? 0 })}
            action={
              <View style={{ alignSelf: 'stretch', gap: tokens.space[3] }}>
                {topic && (
                  <Button full size="L" icon={RobotIcon} loading={training.isPending} onPress={() => setLevelOpen(true)}>
                    {t('mm.train')}
                  </Button>
                )}
                <Button
                  full
                  variant={topic ? 'tinted' : 'filled'}
                  size={topic ? 'M' : 'L'}
                  loading={restart.isPending || restart.isSuccess}
                  disabled={!screen}
                  onPress={() => retry(topic?.topicId ?? null)}
                >
                  {t('mm.retry')}
                </Button>
                {topic && (
                  <Button full variant="gray" tone="neutral" onPress={() => setPickerOpen(true)}>
                    {t('mm.friend')}
                  </Button>
                )}
                <Button full variant="plain" tone="neutral" onPress={() => router.back()}>
                  {t('play.close')}
                </Button>
              </View>
            }
          />
        </StagePanel>
      )}

      {topic && (
        <BotLevelSheet
          open={levelOpen}
          onClose={() => setLevelOpen(false)}
          topicName={topic.name}
          onStart={() => {
            setLevelOpen(false)
            void training.start(topic.topicId, stop)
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
    </MatchmakingStage>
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
  const playerId = useSessionUserId() ?? ''
  const { data: room, isError } = useRoomScreen(roomId)
  const restart = useCreateMatchmaking()
  const training = useTrainingInstead()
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
      ABSENT: { title: t('mm.abortAbsent', { name: opponent ? playerName(opponent.player, t) : t('topic.opponent') }), description: t('mm.abortAbsentText') },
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
    <MatchmakingStage>
      {content && (
        <StagePanel>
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
        </StagePanel>
      )}
      {again && (
        <BotLevelSheet
          open={levelOpen}
          onClose={() => setLevelOpen(false)}
          topicName={again.name}
          onStart={() => {
            setLevelOpen(false)
            void training.start(again.topicId)
          }}
        />
      )}
    </MatchmakingStage>
  )
}

/**
 * L'entraînement à la place de la recherche : `stop` l'arrête d'abord (`false` : un adversaire est trouvé, rien ne
 * part), puis le salon bot s'ouvre. Écran quitté entre-temps : le salon créé trop tard est fermé.
 */
function useTrainingInstead() {
  const startFromRoom = useVersusTransition((versus) => versus.startFromRoom)
  const create = useCreateRoom()
  const cancel = useCancelRoom()
  const difficulty = useBotDifficulty((state) => state.difficulty)
  const [starting, setStarting] = useState(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  return {
    /** Du choix du niveau au face-à-face : le bouton charge jusque-là. */
    isPending: starting,
    start: async (topicId: string, stop: () => Promise<boolean> = () => Promise.resolve(true)) => {
      setStarting(true)
      try {
        if (!(await stop()) || !mounted.current) return setStarting(false)
        const { roomId } = await create.mutateAsync({ body: { topicId, type: 'BOT', difficulty } })
        if (mounted.current) startFromRoom(roomId, { replace: true })
        else cancel.mutate({ path: { roomId } })
      } catch (error) {
        setStarting(false)
        botRoomError(error)
      }
    },
  }
}
