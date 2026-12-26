import { useProfileScreen } from '@joutio/client/player'
import type { TopicItem } from '@joutio/client/topics'
import { countdownOf, useRoomScreen, type DuelPlayerCard } from '@joutio/client/game'
import { useLocalSearchParams } from 'expo-router'
import { useEffect } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Avatar,
  Badge,
  Button,
  ClockCountdownIcon,
  EmptyState,
  IconButton,
  LightningIcon,
  LinkIcon,
  ListGroup,
  ListRow,
  NumberCircleTwoIcon,
  PlayerName,
  QuestionIcon,
  Screen,
  Skeleton,
  TOP_BAR_HEIGHT,
  Text,
  TimerIcon,
  TopicCard,
  XIcon,
  tokens,
  type Icon,
  type TierCode,
  useTheme,
} from '@/design-system'
import { useSessionStore } from '@/features/auth'
import { currentLanguage, formatNumber, t, tierKey, useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { usePendingJoin } from '@/shared/stores/pending-join-store'
import { playerAvatar } from '@/shared/utils/avatar'
import { tierOf } from '@/shared/utils/tier'
import { useServerNow } from '../lib/countdown'
import { errorText } from '@/lib/errors'

/** Conditions du duel, en `ListRow` informatives (`lancer-partie.md` § 2). */
const RULES = (): readonly { icon: Icon; label: string }[] => [
  { icon: TimerIcon, label: t('join.ruleRounds') },
  { icon: LightningIcon, label: t('join.ruleSpeed') },
  { icon: NumberCircleTwoIcon, label: t('join.ruleDouble') },
]

/** Colonne de 370 pt au plus (face-à-face, sujet, conditions, bouton) : sur un grand écran, la page garde une taille de téléphone. */
const COLUMN = { width: '100%', maxWidth: 370, alignSelf: 'center' } as const
const SEAT = 88

type SeatProps = { name: string; src?: string; rating?: number | null; premium?: boolean; guest?: string }

/** Une place du face-à-face : avatar, nom, rang et Elo ; sans compte, une place à prendre (`guest` : son indication). */
function Seat({ name, src, rating, premium, guest }: SeatProps) {
  const { colors, radius } = useTheme()
  const tier: TierCode | undefined = rating != null ? tierOf(rating) : undefined
  return (
    <View style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: tokens.space[3] }}>
      {guest ? (
        <View
          style={{
            width: SEAT,
            height: SEAT,
            borderRadius: radius.full,
            borderWidth: 2,
            borderStyle: 'dashed',
            borderColor: colors.border,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <QuestionIcon size={30} color={colors.muted} />
        </View>
      ) : (
        <Avatar name={name} src={src} tier={tier} size="xxl" decorative />
      )}
      <PlayerName name={name} premium={premium} variant="headline" color={guest ? 'muted' : 'text'} justify="center" />
      {guest ? (
        <Text variant="caption" color="muted" align="center">
          {guest}
        </Text>
      ) : tier && rating != null ? (
        <Badge variant="tier" tier={tier}>
          {t('common.dotPair', { a: t(tierKey(tier)), b: formatNumber(rating, currentLanguage()) })}
        </Badge>
      ) : null}
    </View>
  )
}

function close() {
  if (router.canGoBack()) router.back()
  else router.replace('/home')
}

/**
 * Rejoindre un salon (`lancer-partie.md` § 2, lab `rejoindre.tsx`, refonte face-à-face du 2026-11-14), ouvert par un
 * lien partagé (`joutio://join/{roomId}`), hors onglets : Fermer et échéance en haut, invitation, face-à-face de l'hôte
 * et du joueur (place à prendre sans compte), `TopicCard` du sujet (240 pt), conditions en `ListRow`, « Rejoindre le
 * duel » en bas. L'aperçu se lit sans entrer dans le salon (`useRoomScreen`) ; on y entre en ouvrant le salon. Sans
 * compte, la connexion ramène ici.
 */
export function JoinScreen() {
  const authenticated = useSessionStore((state) => state.authenticated)
  const { roomId } = useLocalSearchParams<{ roomId: string }>()
  return authenticated ? <SignedInJoin roomId={roomId} /> : <JoinContent roomId={roomId} />
}

/** Session ouverte : l'aperçu du salon et la carte du joueur (son profil porte son Elo). */
function SignedInJoin({ roomId }: { roomId: string }) {
  const preview = useRoomScreen(roomId)
  const profile = useProfileScreen().data
  const room = preview.data
  const me = profile?.player ? { player: profile.player, rating: profile.rating, country: profile.country } : undefined
  const unavailable = preview.isError || (room !== undefined && (room.state.status !== 'WAITING_PLAYERS' || room.state.gameId !== null))
  return (
    <JoinContent
      roomId={roomId}
      signedIn={{
        loading: preview.isPending,
        unavailable,
        error: preview.error,
        host: room?.players[0],
        me,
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
  me?: DuelPlayerCard
  topic?: TopicItem
  expiresAt?: string
}

function JoinContent({ roomId, signedIn }: { roomId: string; signedIn?: SignedInView }) {
  const t = useT()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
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
    <View
      style={{
        height: TOP_BAR_HEIGHT,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingLeft: tokens.space[3],
        paddingRight: tokens.space[5],
      }}
    >
      <IconButton icon={XIcon} label={t('play.close')} variant="plain" tone="neutral" onPress={close} />
      {countdown && !unavailable && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] }}>
          <ClockCountdownIcon size={16} color={colors.muted} />
          <Text variant="callout" color="muted">
            {t('room.expiresIn')}{' '}
            <Text variant="callout" mono weight="600">
              {countdown}
            </Text>
          </Text>
        </View>
      )}
    </View>
  )

  if (unavailable)
    return (
      <Screen header={header} contentStyle={{ flexGrow: 1, paddingHorizontal: tokens.space[5] }}>
        <EmptyState
          fill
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

  const host = signedIn?.host
  const me = signedIn?.me
  const topic = signedIn?.topic
  return (
    <Screen
      header={header}
      contentStyle={{ gap: tokens.space[6], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: tokens.space[6] }}
      bottomBar={
        // 370 pt de bouton, centré : la colonne de la page.
        <View style={[COLUMN, { gap: tokens.space[3], paddingTop: tokens.space[3], paddingBottom: Math.max(0, tokens.space[3] - insets.bottom) }]}>
          <View style={{ paddingHorizontal: tokens.space[5] }}>
            <Button full icon={LightningIcon} disabled={signedIn?.loading} onPress={join}>
              {signedIn ? t('join.join') : t('join.signIn')}
            </Button>
          </View>
          {!signedIn && (
            <Text variant="caption" color="muted" align="center">
              {t('join.noAccount')}
            </Text>
          )}
        </View>
      }
    >
      <Text variant="title1" align="center" accessibilityRole="header">
        {host ? t('join.invitedBy', { name: host.player.pseudonym }) : t('join.invited')}
      </Text>
      <View style={[COLUMN, { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[3] }]}>
        {!host ? (
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Skeleton shape="circle" width={SEAT} />
          </View>
        ) : (
          <Seat name={host.player.pseudonym} src={playerAvatar(host.player)} rating={host.rating} premium={host.player.premium} />
        )}
        <View
          style={{ marginTop: 30, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent }}
        >
          <LightningIcon size={14} weight="fill" color={colors.onAccent} />
        </View>
        {me ? (
          <Seat name={me.player.pseudonym} src={playerAvatar(me.player)} rating={me.rating} premium={me.player.premium} />
        ) : (
          <Seat name={t('join.guest')} guest={t('join.guestLogin')} />
        )}
      </View>
      {topic && (
        // Même largeur que les cartes paysage des rails de l'Accueil (240 pt), centrée.
        <TopicCard
          official={topic.official}
          title={topic.name}
          category={topic.category}
          image={topic.bannerUrl ?? undefined}
          style={{ width: '100%', maxWidth: 240, alignSelf: 'center' }}
        />
      )}
      {/* Conditions du duel : lignes informatives. */}
      <ListGroup surface="surface" style={COLUMN}>
        {RULES().map(({ icon, label }, index) => (
          <ListRow key={label} icon={icon} label={label} control="none" last={index === RULES().length - 1} />
        ))}
      </ListGroup>
    </Screen>
  )
}
