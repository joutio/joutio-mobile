import type { TopicItem } from '@joutio/client/topics'
import { countdownOf, useRoomScreen, type DuelPlayerCard } from '@joutio/client/game'
import { useLocalSearchParams } from 'expo-router'
import { useEffect } from 'react'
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
import { useSessionStore } from '@/features/auth'
import { errorText } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { usePendingJoin } from '@/shared/stores/pending-join-store'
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
 * entrer dans le salon (`useRoomScreen`) ; on y entre en ouvrant le salon. Sans compte, rien ne se lit du salon : l'invitation
 * seule, et la connexion ramène ici.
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

function JoinContent({ roomId, signedIn }: { roomId: string; signedIn?: SignedInView }) {
  const t = useT()
  const now = useServerNow()
  const setPending = usePendingJoin((state) => state.set)
  const unavailable = signedIn?.unavailable ?? false
  // Salon disparu ou déjà pris : le lien en attente est oublié (`partage.md` § 3).
  useEffect(() => {
    if (unavailable) setPending(null)
  }, [unavailable, setPending])
  const countdown = countdownOf(signedIn?.expiresAt, now, t)
  const join = () => {
    if (!signedIn) {
      setPending(roomId)
      router.push('/login')
      return
    }
    setPending(null)
    router.replace({ pathname: '/room/[roomId]', params: { roomId } })
  }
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
        <Button full icon={LightningIcon} disabled={signedIn?.loading} onPress={join}>
          {signedIn ? t('join.join') : t('join.signIn')}
        </Button>
        {!signedIn && (
          <Text variant="caption" color="muted" align="center">
            {t('join.noAccount')}
          </Text>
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
              name={host.player.pseudonym}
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
      title={host?.player.pseudonym ?? ''}
      premium={host?.player.premium}
      actions={<BarButton icon={XIcon} label={t('join.close')} onPress={close} />}
      intro={
        host &&
        topic && (
          <View style={{ alignItems: 'center', gap: tokens.space[5] }}>
            <Text variant="title2" align="center">
              {t('join.invites')}
            </Text>
            <TopicChip topic={topic.name} category={topic.category} pictogram={topic.pictogramUrl ?? undefined} official={topic.official} />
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
