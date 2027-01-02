import { playerName } from '@joutio/client/player'
import type { TopicItem } from '@joutio/client/topics'
import { countdownOf, useRoomScreen, type DuelPlayerCard } from '@joutio/client/game'
import { useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'
import {
  Avatar,
  BottomActions,
  Button,
  EmptyState,
  LightningIcon,
  LinkIcon,
  BarButton,
  ParallaxScreen,
  Screen,
  Skeleton,
  Text,
  TOP_BAR_HEIGHT,
  TopicChip,
  XIcon,
  tokens,
} from '@/design-system'
import { GuestLegalNotice, usePlayAsGuest, useSessionStore } from '@/features/auth'
import { errorText, toastError } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { useAfterSignIn } from '@/shared/stores/after-sign-in-store'
import { playerAvatar } from '@/shared/utils/avatar'
import { tierOf } from '@/shared/utils/tier'
import { useServerNow } from '../lib/countdown'

/** L'image du sujet occupe la moitié haute : elle dit tout de suite sur quoi on joue. */
const HERO_HEIGHT = 440
/** Bouton de 370 pt au plus : sur un grand écran, la page garde une taille de téléphone. */
const COLUMN = { width: '100%', maxWidth: 370, alignSelf: 'center' } as const

function close() {
  if (router.canGoBack()) router.back()
  else router.replace('/home')
}

/**
 * Rejoindre un salon (`lancer-partie.md` § 2, lab `rejoindre.tsx`), ouvert par un lien partagé (`joutio://join/{roomId}`), hors
 * onglets : l'image du sujet en grand, l'hôte dessus, ce qu'il propose en une phrase et un seul bouton. L'aperçu se lit sans
 * entrer dans le salon (`useRoomScreen`) ; on y entre en ouvrant le salon. Sans session, rien ne se lit du salon : l'invitation
 * seule ; « Jouer sans compte » crée l'invité et entre dans le salon, « J'ai déjà un compte » ramène ici une fois connecté.
 */
export function JoinScreen() {
  const authenticated = useSessionStore((state) => state.authenticated)
  const { roomId } = useLocalSearchParams<{ roomId: string }>()
  return authenticated ? <SignedInJoin roomId={roomId} /> : <JoinContent roomId={roomId} />
}

/** Session ouverte : l'aperçu du salon. */
function SignedInJoin({ roomId }: { roomId: string }) {
  const preview = useRoomScreen(roomId)
  const room = preview.data
  const unavailable = preview.isError || (room !== undefined && (room.state.status !== 'WAITING_PLAYERS' || room.state.gameId !== null))
  return (
    <JoinContent
      roomId={roomId}
      signedIn={{
        loading: preview.isPending,
        unavailable,
        error: preview.error,
        host: room?.players[0],
        topic: room?.topic,
        expiresAt: room?.state.expiresAt,
      }}
    />
  )
}

interface SignedInView {
  loading: boolean
  unavailable: boolean
  /** La lecture de l'aperçu a échoué : sa raison. */
  error: unknown
  /** L'initiateur, premier des joueurs assis. */
  host?: DuelPlayerCard
  topic?: TopicItem
  expiresAt?: string
}

/** Sans session : jouer tout de suite en invité, ou se connecter et revenir à l'invitation. */
function SignedOutActions({ roomId }: { roomId: string }) {
  const t = useT()
  const guest = usePlayAsGuest()
  const openAfter = useAfterSignIn((state) => state.set)
  const opening = guest.isPending || Boolean(guest.data)
  return (
    <>
      <Button
        full
        icon={LightningIcon}
        loading={opening}
        onPress={() => {
          openAfter({ pathname: '/room/[roomId]', params: { roomId } })
          guest.mutate(undefined, { onError: (error) => toastError(error, t('guest.playError')) })
        }}
      >
        {t('guest.play')}
      </Button>
      <Button
        full
        variant="plain"
        tone="neutral"
        disabled={opening}
        onPress={() => {
          openAfter({ pathname: '/join/[roomId]', params: { roomId } })
          router.push('/login')
        }}
      >
        {t('guest.haveAccount')}
      </Button>
      <GuestLegalNotice />
    </>
  )
}

function JoinContent({ roomId, signedIn }: { roomId: string; signedIn?: SignedInView }) {
  const t = useT()
  const now = useServerNow()
  const unavailable = signedIn?.unavailable ?? false
  const countdown = countdownOf(signedIn?.expiresAt, now, t)
  const header = (
    <View style={{ height: TOP_BAR_HEIGHT, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: tokens.space[4] }}>
      <BarButton icon={XIcon} label={t('join.close')} onPress={close} />
    </View>
  )

  if (unavailable)
    return (
      <Screen header={header} contentStyle={{ flexGrow: 1, paddingHorizontal: tokens.space[5] }}>
        <EmptyState
          icon={LinkIcon}
          title={t('join.unavailableTitle')}
          description={signedIn?.error ? errorText(signedIn.error) : t('join.unavailableText')}
          action={
            <Button full onPress={() => router.replace('/topics')}>
              {t('join.explore')}
            </Button>
          }
        />
      </Screen>
    )

  const actions = (
    <BottomActions>
      <View style={[COLUMN, { gap: tokens.space[3] }]}>
        {signedIn ? (
          <Button full icon={LightningIcon} disabled={signedIn.loading} onPress={() => router.replace({ pathname: '/room/[roomId]', params: { roomId } })}>
            {t('join.join')}
          </Button>
        ) : (
          <SignedOutActions roomId={roomId} />
        )}
        {countdown && (
          <Text variant="caption" color="muted" align="center">
            {t('join.expiresIn')}{' '}
            <Text variant="caption" color="muted" mono>
              {countdown}
            </Text>
          </Text>
        )}
      </View>
    </BottomActions>
  )

  if (!signedIn)
    return (
      <Screen header={header} contentStyle={{ flexGrow: 1, paddingHorizontal: tokens.space[5] }} bottomBar={actions}>
        <EmptyState icon={LightningIcon} title={t('join.invited')} description={t('join.rules')} />
      </Screen>
    )

  const { host, topic } = signedIn
  return (
    <ParallaxScreen
      heroHeight={HERO_HEIGHT}
      centered
      back={false}
      image={topic?.bannerUrl ?? undefined}
      eyebrow={
        // 24 pt jusqu'au pseudonyme : le cadre de rang déborde de l'avatar.
        <View style={{ marginBottom: tokens.space[5] }}>
          {host ? (
            <Avatar
              name={playerName(host.player, t)}
              src={playerAvatar(host.player)}
              tier={host.rating != null ? tierOf(host.rating) : undefined}
              size="preview"
              decorative
            />
          ) : (
            <Skeleton shape="circle" width={140} />
          )}
        </View>
      }
      title={host ? playerName(host.player, t) : ''}
      premium={host?.player.premium}
      actions={<BarButton icon={XIcon} label={t('join.close')} onPress={close} />}
      intro={
        host &&
        topic && (
          <View style={{ alignItems: 'center', gap: tokens.space[5] }}>
            <Text variant="title2" align="center">
              {t('join.invites')}
            </Text>
            <TopicChip topic={topic.name} category={topic.category} official={topic.official} />
            <Text variant="callout" color="muted" align="center">
              {t('join.rules')}
            </Text>
          </View>
        )
      }
      bottomBar={actions}
    />
  )
}
