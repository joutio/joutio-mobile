import { useSessionScreen } from '@joutio/client/account'
import {
  countdownOf,
  isInitiator,
  opponentPlaceOf,
  placeOf,
  PREPARATION_STEPS,
  preparationComplete,
  preparationStep,
  reminderState,
  roomFailureKind,
  roomRefusalOf,
  roomRefusalText,
  useCancelRoom,
  useRemindRoom,
  useRoomPresence,
  useRoomScreen,
  waitingDetail,
  type DuelPlayerCard,
  type RoomFailureKind,
  type RoomRefusal,
  type RoomScreen as RoomScreenData,
} from '@joutio/client/game'
import { useIsFocused, useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, type ReactNode } from 'react'
import { View } from 'react-native'
import {
  Button,
  EmptyState,
  haptic,
  LightningIcon,
  LargeTitleSpacer,
  Pill,
  PreparationSteps,
  RobotIcon,
  RoomPlayers,
  Screen,
  ShareNetworkIcon,
  Spinner,
  SwordIcon,
  Text,
  TopicChip,
  toast,
  tokens,
  useTheme,
  WarningCircleIcon,
  type RoomPlayer,
} from '@/design-system'
import { useSessionUserId } from '@/features/auth'
import { useShare } from '@/features/share'
import { useT } from '@/lib/i18n'
import { useServerClock } from '@/lib/realtime/server-clock'
import { router } from '@/shared/navigation/router'
import { playerAvatar } from '@/shared/utils/avatar'
import { botTier, tierOf } from '@/shared/utils/tier'
import { useServerNow } from '../lib/countdown'
import { toastError } from '@/lib/errors'
import { errorText } from '@/lib/errors'

type RoomStatus = RoomScreenData['state']['status']

const TERMINAL: readonly RoomStatus[] = ['CANCELLED', 'EXPIRED', 'FAILED']

const FAILURE_TEXT = {
  language: 'room.failedLanguageText',
  topic: 'room.failedTopicText',
  timeout: 'room.failedTimeoutText',
  unknown: 'room.failedText',
} as const satisfies Record<RoomFailureKind, string>

/**
 * Salon de préparation (`defis.md` § 2) : **un seul écran pour toute salle** (partagée, défi, revanche, appariement,
 * bot). L'écran vient du BFF (`useRoomScreen`) ; le joueur est
 * dans le salon tant que l'écran est ouvert (`useRoomPresence`).
 */
export function RoomScreen() {
  const { roomId, fromPush } = useLocalSearchParams<{ roomId: string; fromPush?: string }>()
  const t = useT()
  const { colors } = useTheme()
  const screen = useRoomScreen(roomId)
  const { refusal, retry } = useRoomPresence(roomId)
  // Portée par l'écran : le salon annulé se relit avant le départ, la commande doit survivre à cette relecture.
  const cancel = useCancelRoom()
  const closing = cancel.isPending || cancel.isSuccess
  useServerClock()

  const status = screen.data?.state.status
  const gone = refusal === 'GONE' || (screen.error !== null && roomRefusalOf(screen.error.type) === 'GONE')
  const ended = gone || (status !== undefined && TERMINAL.includes(status))

  // Ouvert depuis une notification sur un salon déjà fini : retour aux Défis plutôt qu'un écran de fin.
  useEffect(() => {
    if (fromPush !== '1' || !ended || closing) return
    toast.info(t('mobile.room.unavailable'))
    router.replace('/challenges')
  }, [fromPush, ended, closing, t])

  if (gone && !closing) return <Ended title={t('room.notFoundTitle')} description={t('room.notFoundText')} />
  if (screen.data) {
    const { state } = screen.data
    if (state.status === 'FAILED') return <Ended title={t('room.failedTitle')} description={t(FAILURE_TEXT[roomFailureKind(state.failureReason)])} />
    if (state.status === 'CANCELLED' && !closing) return <Ended title={t('room.cancelledTitle')} description={t('room.cancelledText')} />
    if (state.status === 'EXPIRED') return <Ended title={t('room.expiredTitle')} description={t('room.expiredText')} />
    return <Salon room={screen.data} refusal={refusal} onRetry={retry} cancel={cancel} />
  }
  return (
    <Frame>
      {screen.isError ? (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('room.presenceError')}
          description={errorText(screen.error)}
          action={
            <Button style={{ alignSelf: 'center' }} loading={screen.isRefetching} onPress={() => void screen.refetch()}>
              {t('callback.retry')}
            </Button>
          }
        />
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Spinner size={24} color={colors.muted} />
        </View>
      )}
    </Frame>
  )
}

/** Le salon ouvert : face-à-face, étapes de préparation, puis l'arène dès que la partie existe. */
function Salon({
  room,
  refusal,
  onRetry,
  cancel,
}: {
  room: RoomScreenData
  refusal: RoomRefusal | null
  onRetry: () => void
  cancel: ReturnType<typeof useCancelRoom>
}) {
  const t = useT()
  const playerId = useSessionUserId() ?? ''
  const self = useSessionScreen().data?.player
  const now = useServerNow()
  const focused = useIsFocused()
  const share = useShare()
  const remind = useRemindRoom()
  const { roomId, origin, topic, players, state } = room

  // La partie est créée : l'arène remplace le salon (le retour ramène à l'écran d'avant).
  const opened = useRef(false)
  useEffect(() => {
    if (!focused || !state.gameId || opened.current) return
    opened.current = true
    router.replace({ pathname: '/duel/[gameId]', params: { gameId: state.gameId } })
  }, [focused, state.gameId])

  const bot = origin === 'BOT'
  const waiting = state.status === 'WAITING_PLAYERS'
  const cardOf = (id: string | undefined) => players.find((card) => card.player.playerId === id)
  const mine = placeOf(state, playerId)
  const opponentPlace = opponentPlaceOf(state, playerId)
  const opponentCard = cardOf(opponentPlace?.playerId)
  const opponentName = bot ? t('topic.bot') : (opponentCard?.player.pseudonym ?? null)

  // Avant d'être assis (lien partagé), le joueur se voit sous la carte de sa session.
  const meCard = cardOf(playerId)
  const meSeat: RoomPlayer = {
    ...seatOf(meCard ?? (self ? { player: self, rating: null, country: null } : undefined)),
    away: !mine?.present,
    status: mine?.present ? t('room.inRoom') : t('room.connecting'),
  }
  const opponentSeat: RoomPlayer | undefined = bot
    ? { name: t('topic.bot'), tier: room.botDifficulty ? botTier(room.botDifficulty) : undefined, status: t('room.ready') }
    : opponentPlace
      ? { ...seatOf(opponentCard), name: opponentName ?? t('topic.opponent'), away: !opponentPlace.present }
      : undefined

  const reminder = reminderState(room, playerId, now)
  const reminderSeconds = reminder.cooldownEndsAt ? Math.max(0, Math.ceil((reminder.cooldownEndsAt - now) / 1000)) : 0
  const countdown = waiting ? countdownOf(state.expiresAt, now, t) : null
  const kind = bot
    ? { pill: { icon: RobotIcon, label: t('room.training') }, cancel: t('room.cancelDuel') }
    : origin === 'SHARED'
      ? { pill: null, cancel: t('room.closeRoom') }
      : origin === 'MATCHMAKING'
        ? { pill: { icon: SwordIcon, label: t('mm.ranked') }, cancel: t('room.cancelDuel') }
        : { pill: { icon: SwordIcon, label: t('room.challenge') }, cancel: t('room.cancelChallenge') }
  const remindLabel = t('room.wizz', { name: opponentName ?? t('room.opponentFallback') })

  // Le bouton attend la réponse, puis l'écran se ferme ; il reste en attente jusqu'à son départ.
  const close = () => {
    cancel.mutate({ path: { roomId } }, { onSuccess: () => router.back(), onError: (error) => toastError(error, t('play.closeError')) })
  }

  return (
    <Frame
      footer={
        <>
          {refusal && (
            <View style={{ gap: tokens.space[2] }}>
              <Text variant="caption" color="muted" align="center">
                {roomRefusalText(refusal, t)}
              </Text>
              <Button full variant="gray" tone="neutral" onPress={onRetry}>
                {t('callback.retry')}
              </Button>
            </View>
          )}
          {(reminder.available || remind.isPending || reminderSeconds > 0) && (
            <Button
              full
              icon={LightningIcon}
              loading={remind.isPending}
              disabled={!reminder.available}
              accessibilityLabel={remindLabel}
              onPress={() =>
                remind.mutate({ path: { roomId } }, { onSuccess: () => haptic('light'), onError: (error) => toastError(error, t('play.wizzError')) })
              }
            >
              {reminderSeconds > 0 ? t('room.wizzIn', { seconds: reminderSeconds }) : remindLabel}
            </Button>
          )}
          {origin === 'SHARED' && waiting && (
            <Button
              full
              size="L"
              icon={ShareNetworkIcon}
              onPress={() => share({ kind: 'room', id: roomId, message: t('mobile.room.shareMessage', { topic: topic.name }) })}
            >
              {t('share.roomButton')}
            </Button>
          )}
          {isInitiator(state, playerId) && (
            <Button full size="L" variant="tinted" tone="destructive" loading={cancel.isPending || cancel.isSuccess} onPress={close}>
              {kind.cancel}
            </Button>
          )}
        </>
      }
    >
      <View style={{ alignItems: 'center', gap: tokens.space[3] }}>
        {/* Un salon partagé ne redit pas son titre : seule une autre origine s'annonce. */}
        {kind.pill && (
          <Pill icon={kind.pill.icon} style={{ alignSelf: 'center' }}>
            {kind.pill.label}
          </Pill>
        )}
        <View accessible accessibilityRole="header" accessibilityLabel={topic.name} style={{ maxWidth: '100%' }}>
          <TopicChip topic={topic.name} category={topic.category} />
        </View>
        {countdown && (
          <Text variant="callout" color="muted" accessibilityLabel={t('room.expiresA11y', { countdown })}>
            {t('room.expiresIn')}{' '}
            <Text variant="callout" mono color="muted">
              {countdown}
            </Text>
          </Text>
        )}
      </View>
      <RoomPlayers me={meSeat} opponent={opponentSeat} />
      <PreparationSteps
        steps={PREPARATION_STEPS.map((key) => ({ id: key, label: `${t(key)}…` }))}
        current={preparationStep(state.status)}
        detail={waiting ? waitingDetail(state, playerId, opponentName, t) : undefined}
        engaged={!waiting}
        complete={preparationComplete(state.status)}
      />
    </Frame>
  )
}

/** Le siège d'un joueur : pseudonyme, avatar, palier de son Elo, Premium. */
function seatOf(card: DuelPlayerCard | undefined): RoomPlayer {
  if (!card) return { name: '' }
  return {
    name: card.player.pseudonym,
    src: playerAvatar(card.player),
    tier: card.rating === null ? undefined : tierOf(card.rating),
    premium: card.player.premium,
  }
}

/** Page du salon : barre « Salon » avec retour, contenu défilant, actions fixes en pied. */
function Frame({ footer, children }: { footer?: ReactNode; children: ReactNode }) {
  const t = useT()
  return (
    <Screen
      title={t('room.title')}
      back={t('topic.back')}
      onBack={() => router.back()}
      scroll={footer !== undefined}
      contentStyle={footer ? { gap: tokens.space[6], padding: tokens.space[5] } : undefined}
      bottomBar={footer ? <View style={{ gap: tokens.space[3], padding: tokens.space[5] }}>{footer}</View> : undefined}
    >
      {/* Sans pied, l'écran ne défile pas : la place du grand titre se réserve ici. */}
      {footer === undefined && <LargeTitleSpacer />}
      {children}
    </Screen>
  )
}

/** Fin du salon sans duel : fermé, expiré, échec ou introuvable. */
function Ended({ title, description }: { title: string; description: string }) {
  const t = useT()
  const { colors } = useTheme()
  return (
    <Frame>
      <View style={{ flex: 1, justifyContent: 'center', padding: tokens.space[5], backgroundColor: colors.bg }}>
        <EmptyState
          icon={WarningCircleIcon}
          title={title}
          description={description}
          action={
            <Button style={{ alignSelf: 'center' }} onPress={() => router.back()}>
              {t('topic.back')}
            </Button>
          }
        />
      </View>
    </Frame>
  )
}
