import { useSessionScreen } from '@joutio/client/account'
import { playerName } from '@joutio/client/player'
import {
  countdownOf,
  opponentPlaceOf,
  placeOf,
  reminderState,
  roomFailureKind,
  roomRefusalOf,
  roomRefusalText,
  useCancelRoom,
  useRemindRoom,
  useRoomPresence,
  useRoomScreen,
  useRoomStart,
  type DuelPlayerCard,
  type RoomFailureKind,
  type RoomRefusal,
  type RoomScreen as RoomScreenData,
} from '@joutio/client/game'
import { useIsFocused, useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, type ReactNode } from 'react'
import { View } from 'react-native'
import {
  BottomActions,
  Button,
  CountdownButton,
  EmptyState,
  haptic,
  LightningIcon,
  LargeTitleSpacer,
  RoomPlayers,
  Screen,
  ShareNetworkIcon,
  SmileyIcon,
  Spinner,
  Text,
  TopicChip,
  toast,
  tokens,
  useTheme,
  WarningCircleIcon,
  type RoomPlayer,
} from '@/design-system'
import { useSessionUserId } from '@/features/auth'
import { useChat } from '@/features/chat'
import { useShare } from '@/features/share'
import type { Translator } from '@joutio/client/core/i18n'
import { useT } from '@/lib/i18n'
import { readServerNow, useServerClock } from '@/lib/realtime/server-clock'
import { router } from '@/shared/navigation/router'
import { playerAvatar } from '@/shared/utils/avatar'
import { botTier, tierOf } from '@/shared/utils/tier'
import { useServerNow } from '../lib/countdown'
import { toastError } from '@/lib/errors'
import { errorText } from '@/lib/errors'
import { useVersusTransition } from '@/features/duel/lib/versus-transition'

type RoomStatus = RoomScreenData['state']['status']

const TERMINAL: readonly RoomStatus[] = ['CANCELLED', 'EXPIRED', 'FAILED']

const FAILURE_TEXT = {
  language: 'room.failedLanguageText',
  topic: 'room.failedTopicText',
  unknown: 'room.failedText',
} as const satisfies Record<RoomFailureKind, string>

/**
 * Salon de préparation (`salon.md`) : **un seul écran pour toute salle** (partagée, défi, revanche, appariement,
 * bot). L'écran vient du serveur (`useRoomScreen`) ; le joueur est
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

  // Ouvert depuis une notification sur un salon déjà fini : retour aux Salons plutôt qu'un écran de fin.
  useEffect(() => {
    if (fromPush !== '1' || !ended || closing) return
    toast.info(t('mobile.room.unavailable'))
    router.dismissTo({ pathname: '/social', params: { tab: 'rooms' } })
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
            <Button loading={screen.isRefetching} onPress={() => void screen.refetch()}>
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

/** Le salon ouvert : face-à-face, puis l'arène dès que la partie existe. */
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
  const start = useRoomStart(room, { serverNow: readServerNow })
  const focused = useIsFocused()
  const share = useShare()
  const remind = useRemindRoom()
  const { roomId, origin, topic, players, state } = room

  // La partie est créée : `VersusIntro` se ferme sur le salon, puis l'arène le remplace (le retour ramène à l'écran
  // d'avant).
  const startVersus = useVersusTransition((versus) => versus.startFromRoom)
  const opened = useRef(false)
  useEffect(() => {
    if (!focused || !state.gameId || opened.current) return
    opened.current = true
    startVersus(roomId, { replace: true })
  }, [focused, startVersus, roomId, state.gameId])

  const bot = origin === 'BOT'
  const waiting = state.status === 'WAITING_PLAYERS'
  const cardOf = (id: string | undefined) => players.find((card) => card.player.playerId === id)
  const mine = placeOf(state, playerId)
  const opponentPlace = opponentPlaceOf(state, playerId)
  const opponentCard = cardOf(opponentPlace?.playerId)
  const opponentName = bot ? t('topic.bot') : opponentCard ? playerName(opponentCard.player, t) : null

  // Avant d'être assis (lien partagé), le joueur se voit sous la carte de sa session.
  const meCard = cardOf(playerId)
  const meSeat: RoomPlayer = {
    ...seatOf(meCard ?? (self ? { player: self, rating: null, country: null } : undefined), t),
    away: !mine?.present,
    status: mine?.present ? t('room.inRoom') : t('room.connecting'),
  }
  const opponentSeat: RoomPlayer | undefined = bot
    ? { name: t('topic.bot'), tier: room.botDifficulty ? botTier(room.botDifficulty) : undefined, status: t('room.ready') }
    : opponentPlace
      ? { ...seatOf(opponentCard, t), name: opponentName ?? t('topic.opponent'), away: !opponentPlace.present }
      : undefined

  const reminder = reminderState(room, playerId, now)
  const reminderSeconds = reminder.cooldownEndsAt ? Math.max(0, Math.ceil((reminder.cooldownEndsAt - now) / 1000)) : 0
  const countdown = waiting ? countdownOf(state.expiresAt, now, t) : null
  const cancelLabel = origin === 'SHARED' ? t('room.closeRoom') : bot || origin === 'MATCHMAKING' ? t('room.cancelDuel') : t('room.cancelChallenge')
  const remindLabel = t('room.wizz', { name: opponentName ?? t('room.opponentFallback') })

  const chat = useChat({
    place: { roomId },
    chat: room.chat,
    playerId,
    names: { me: meSeat.name, opponent: opponentName ?? t('topic.opponent') },
    onOpen: () => router.push({ pathname: '/room/[roomId]/chat', params: { roomId } }),
  })

  // Le bouton attend la réponse, puis l'écran se ferme ; il reste en attente jusqu'à son départ.
  const close = () => {
    cancel.mutate({ path: { roomId } }, { onSuccess: () => router.back(), onError: (error) => toastError(error, t('play.closeError')) })
  }

  return (
    <Frame
      actions={chat?.button}
      overlay={chat?.sheet}
      footer={
        <>
          {refusal && (
            <View style={{ gap: tokens.space[3] }}>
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
          {origin === 'SHARED' && waiting && !start.starting && (
            <Button
              full
              size="L"
              icon={ShareNetworkIcon}
              onPress={() => share({ kind: 'room', id: roomId, message: t('mobile.room.shareMessage', { topic: topic.name }) })}
            >
              {t('share.roomButton')}
            </Button>
          )}
          {/* Les deux joueurs là, le bouton qui fermait le salon annule la partie qui va partir, sans changer de place. */}
          {mine &&
            (start.starting ? (
              <CountdownButton
                full
                size="L"
                variant="tinted"
                tone="destructive"
                countdown={start.countdown}
                running={start.running}
                loading={cancel.isPending || cancel.isSuccess}
                onPress={close}
              >
                {t('mm.cancelMatch')}
              </CountdownButton>
            ) : (
              <Button full size="L" variant="tinted" tone="destructive" loading={cancel.isPending || cancel.isSuccess} onPress={close}>
                {cancelLabel}
              </Button>
            ))}
          {start.starting ? (
            <Text variant="caption" color="muted" align="center" accessibilityLiveRegion="polite">
              {t('room.starting')}
            </Text>
          ) : (
            countdown && (
              <Text variant="caption" color="muted" align="center" accessibilityLabel={t('room.expiresA11y', { countdown })}>
                {t('room.expiresIn')}{' '}
                <Text variant="caption" mono color="muted">
                  {countdown}
                </Text>
              </Text>
            )
          )}
        </>
      }
    >
      <View style={{ alignItems: 'center' }}>
        <View accessible accessibilityRole="header" accessibilityLabel={topic.name} style={{ maxWidth: '100%' }}>
          <TopicChip topic={topic.name} category={topic.category} official={topic.official} />
        </View>
      </View>
      <RoomPlayers
        me={{ ...meSeat, bubble: chat?.bubbles.me }}
        opponent={opponentSeat && { ...opponentSeat, bubble: chat?.bubbles.opponent }}
        onReady={start.onReady}
      />
      {chat && (
        <Button full variant="gray" tone="neutral" icon={SmileyIcon} {...chat.interact}>
          {t('chat.interact')}
        </Button>
      )}
    </Frame>
  )
}

/** Le siège d'un joueur : pseudonyme, avatar, palier de son Elo, Premium. */
function seatOf(card: DuelPlayerCard | undefined, t: Translator): RoomPlayer {
  if (!card) return { name: '' }
  return {
    name: playerName(card.player, t),
    src: playerAvatar(card.player),
    tier: card.rating === null ? undefined : tierOf(card.rating),
    premium: card.player.premium,
  }
}

/** Page du salon : barre « Salon » avec retour, contenu défilant, actions fixes en pied. */
function Frame({ footer, actions, overlay, children }: { footer?: ReactNode; actions?: ReactNode; overlay?: ReactNode; children: ReactNode }) {
  const t = useT()
  return (
    <Screen
      title={t('room.title')}
      back={t('topic.back')}
      onBack={() => router.back()}
      actions={actions}
      overlay={overlay}
      scroll={footer !== undefined}
      contentStyle={footer ? { gap: tokens.space[9], padding: tokens.space[5] } : undefined}
      bottomBar={footer ? <BottomActions>{footer}</BottomActions> : undefined}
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
          action={<Button onPress={() => router.back()}>{t('topic.back')}</Button>}
        />
      </View>
    </Frame>
  )
}
