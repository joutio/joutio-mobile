import { countryName } from '@joutio/client/core/geo'
import { useCancelRoom, useCreateRoom, useMatchmakingScreen, useRoomScreen, useStartMatchmaking } from '@joutio/client/game'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Avatar,
  Button,
  departSeat,
  type MeasurableView,
  CheckCircleIcon,
  EmptyState,
  haptic,
  MatchmakingMap,
  Notice,
  PlayerName,
  RobotIcon,
  Text,
  toast,
  tokens,
  TopicChip,
  TopBannerFrame,
  useScreenTopInset,
  useTheme,
  useToastSuppression,
} from '@/design-system'
import { BotLevelSheet, PlayerPickerSheet } from '@/features/topic/components/duel-sheet'
import { formatNumber } from '@/features/topic/lib/format'
import { currentLanguage, tierKey, useT } from '@/lib/i18n'
import { useServerClock } from '@/lib/realtime/server-clock'
import { router } from '@/shared/navigation/router'
import { playerAvatar } from '@/shared/utils/avatar'
import { tierOf } from '@/shared/utils/tier'
import { botRoomError, useAutoTrain, useBotDifficulty } from '../hooks/use-play'
import { useSecondsUntil } from '../lib/countdown'
import { searchPlayers } from '../lib/search-players'
import { toastError } from '@/lib/errors'
import { useRevealSearch } from '../lib/search-transition'

/** Position de l'adversaire trouvé : la salle n'expose pas de coordonnées, la carte se pose sur l'Europe. */
const FOUND_AT = { lon: 2.35, lat: 46.6 }
/** Temps laissé sur la carte de l'adversaire trouvé avant d'ouvrir le salon (`matchmaking.md`). */
const FOUND_MS = 1200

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
 * Recherche d'adversaire (`matchmaking.md`) : plein écran, carte en fond. L'écran vient du BFF
 * (`useMatchmakingScreen`) ; quitter l'écran
 * annule la recherche. Le décompte suit l'échéance serveur (`deadlineAt`). À l'expiration, le serveur ne bascule
 * jamais seul vers un bot : l'entraînement automatique (réglage du joueur) ou les choix.
 */
/** Lit le salon pendant « Adversaire trouvé » : sa page s'ouvre remplie, les avatars ont leur place d'arrivée. */
function PreloadRoom({ roomId }: { roomId: string }) {
  useRoomScreen(roomId)
  return null
}

export function MatchmakingScreen() {
  const t = useT()
  useToastSuppression()
  useServerClock()
  const { matchmakingId } = useLocalSearchParams<{ matchmakingId: string }>()
  const { colors, radius } = useTheme()
  const insets = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const { data: screen, isError } = useMatchmakingScreen(matchmakingId)
  useRevealSearch(screen !== undefined || isError)
  const status = screen?.state.status ?? 'SEARCHING'
  const roomId = screen?.state.roomId ?? null
  const topic = screen?.topic
  const seconds = useSecondsUntil(screen?.state.deadlineAt)
  const autoTrain = useAutoTrain()
  const [players] = useState(searchPlayers)
  const training = useTrainingAfterSearch()
  const restart = useStartMatchmaking()
  const [pickerOpen, setPickerOpen] = useState(false)
  const [levelOpen, setLevelOpen] = useState(false)
  const foundSeat = useRef<MeasurableView>(null)

  const opponent = screen?.opponent ?? null
  const opponentName = opponent?.player.pseudonym ?? t('topic.opponent')
  const opponentTier = opponent?.rating == null ? undefined : tierOf(opponent.rating)
  const opponentMeta = [
    opponentTier ? t(tierKey(opponentTier)) : undefined,
    opponent?.rating == null ? undefined : formatNumber(opponent.rating),
    opponent?.country ? countryName(opponent.country, currentLanguage()) : undefined,
    t('mm.starting'),
  ]
    .filter(Boolean)
    .join(' · ')

  // Visage de l'adversaire au moment de partir : il ne relance pas la temporisation.
  const foundFace = useRef({ name: opponentName, src: playerAvatar(opponent?.player), tier: opponentTier })
  useEffect(() => {
    foundFace.current = { name: opponentName, src: playerAvatar(opponent?.player), tier: opponentTier }
  })

  // Adversaire trouvé : un temps sur sa carte, puis le salon prépare le duel.
  useEffect(() => {
    if (status !== 'COMPLETED' || !roomId) return
    haptic('light')
    const timer = setTimeout(() => {
      // L'avatar de l'adversaire quitte sa carte pour sa place dans le salon.
      departSeat(foundSeat.current, foundFace.current)
      router.replace({ pathname: '/room/[roomId]', params: { roomId, found: '1' } })
    }, FOUND_MS)
    return () => clearTimeout(timer)
  }, [status, roomId])

  // Expirée, réglage activé : l'entraînement démarre seul, une fois.
  const autoTrained = useRef(false)
  useEffect(() => {
    if (status !== 'EXPIRED' || !autoTrain.enabled || !topic || autoTrained.current) return
    autoTrained.current = true
    training.start(topic.topicId)
  }, [status, autoTrain.enabled, topic, training])

  // Échec de la recherche : retour, avec son message.
  useEffect(() => {
    if (status !== 'FAILED') return
    toast.error(t('mm.failed'), { description: t('mm.failedText') })
    router.back()
  }, [status, t])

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

  return (
    <TopBannerFrame style={{ backgroundColor: colors.bg }}>
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <MatchmakingMap
          width={width}
          height={height}
          state={found ? 'found' : 'search'}
          // L'entraînement automatique garde les joueurs qui apparaissent (2026-11-15), comme la recherche.
          pins={status === 'SEARCHING' || (status === 'EXPIRED' && autoTrain.enabled) ? players : []}
          opponent={found ? { name: opponentName, src: playerAvatar(opponent?.player), ...FOUND_AT, label: opponent?.player.pseudonym } : undefined}
        />
        {!found && <Chrome />}

        {status === 'SEARCHING' && (
          // Même hauteur que l'entraînement automatique (2026-11-15) : « Annuler la recherche » au même endroit.
          <View style={[bottom, { bottom: insets.bottom + tokens.space[8], alignItems: 'center', gap: tokens.space[4] }]}>
            {topic && <TopicChip topic={topic.name} category={topic.category} />}
            <View
              accessible
              accessibilityRole="timer"
              accessibilityLabel={seconds === null ? t('mm.searchingShort') : t('mm.searchingA11y', { seconds })}
              style={{
                height: 40,
                flexDirection: 'row',
                alignItems: 'center',
                gap: tokens.space[4],
                paddingHorizontal: tokens.space[5],
                borderRadius: radius.full,
                backgroundColor: colors.accent,
              }}
            >
              <Text variant="callout" weight="600" color="onAccent">
                {t('mm.searching')}
              </Text>
              {seconds !== null && (
                <Text variant="callout" weight="600" mono color="onAccent">
                  {seconds} s
                </Text>
              )}
            </View>
            <Button full size="L" variant="tinted" tone="destructive" onPress={() => router.back()}>
              {t('mm.cancel')}
            </Button>
          </View>
        )}

        {found && roomId && <PreloadRoom roomId={roomId} />}
        {found && (
          <View style={[bottom, { alignItems: 'center', gap: tokens.space[3] }]}>
            {topic && <TopicChip topic={topic.name} category={topic.category} />}
            <View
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
              <View ref={foundSeat} collapsable={false}>
                <Avatar name={opponentName} src={playerAvatar(opponent?.player)} tier={opponentTier} size="lg" decorative />
              </View>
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
            </View>
          </View>
        )}

        {status === 'EXPIRED' && autoTrain.enabled && (
          // Plus haut et plus espacé (2026-11-15) : « Annuler l'entraînement » à portée de pouce, loin du bord.
          <View style={[bottom, { bottom: insets.bottom + tokens.space[8], gap: tokens.space[6] }]}>
            <Notice tone="training" title={t('mm.autoTitle')} message={t('mm.autoText')} />
            <Button full size="L" variant="tinted" tone="destructive" onPress={() => router.back()}>
              {t('mm.cancelTraining')}
            </Button>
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
                paddingVertical: tokens.space[6],
                paddingHorizontal: tokens.space[5],
              },
            ]}
          >
            <EmptyState
              icon={RobotIcon}
              title={t('mm.noneTitle')}
              description={t('mm.noneText', { topic: topic?.name ?? '' })}
              action={
                <View style={{ alignSelf: 'stretch', gap: tokens.space[3] }}>
                  <Button full size="L" icon={RobotIcon} loading={training.isPending} disabled={!topic} onPress={() => setLevelOpen(true)}>
                    {t('mm.train')}
                  </Button>
                  <View style={{ flexDirection: 'row', gap: tokens.space[3] }}>
                    <Button
                      full
                      variant="tinted"
                      style={{ flex: 1 }}
                      loading={restart.isPending || restart.isSuccess}
                      disabled={!topic}
                      onPress={() => topic && retry(topic.topicId)}
                    >
                      {t('mm.retry')}
                    </Button>
                    <Button full variant="gray" tone="neutral" style={{ flex: 1 }} onPress={() => setPickerOpen(true)}>
                      {t('mm.friend')}
                    </Button>
                  </View>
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
 * Entraînement après une recherche vaine : le salon bot, puis son écran à la place de la recherche. Écran quitté
 * entre-temps (« Annuler l'entraînement ») : le salon créé trop tard est fermé.
 */
function useTrainingAfterSearch() {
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
    start: (topicId: string) =>
      create.mutate(
        { body: { topicId, type: 'BOT', difficulty } },
        {
          onSuccess: ({ roomId }) => {
            if (mounted.current) router.replace({ pathname: '/room/[roomId]', params: { roomId } })
            else cancel.mutate({ path: { roomId } })
          },
          onError: botRoomError,
        },
      ),
  }
}
