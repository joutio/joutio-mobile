import { type ChallengesTab } from '@joutio/client/account'
import { contentOfPages } from '@joutio/client/core'
import {
  CHALLENGE_SORTS,
  DEFAULT_CHALLENGE_SORT,
  useAcceptChallenge,
  useCancelChallenge,
  useChallengesScreen,
  useDeclineChallenge,
  useRemindChallenge,
  type ChallengeItem,
  type ChallengeSort,
  type RoomItem,
} from '@joutio/client/game'
import type { PlayerCard } from '@joutio/client/player'
import { useFocusEffect, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { View } from 'react-native'
import {
  Button,
  ChallengeListRow,
  DoorOpenIcon,
  DragToLoadMore,
  EmptyState,
  FeedFooter,
  FloatingButton,
  LightningIcon,
  ListGroup,
  ListRow,
  ListSummary,
  PlusIcon,
  Screen,
  SectionHeader,
  showDialog,
  Skeleton,
  SwordIcon,
  TabLoadMoreScrollView,
  TabScrollView,
  TabsScrollView,
  toast,
  tokens,
  useGuardedRefresh,
  WarningCircleIcon,
  type CollapsibleTabsRef,
} from '@/design-system'
import { useOpenPlayer } from '@/features/me'
import { NotificationButton } from '@/features/notifications/components/notification-button'
import { useCreatePrivateRoom } from '@/features/play/hooks/use-play'
import { ChallengePlayerSheet } from '@/features/social/components/challenge-player-sheet'
import { ContactPickerSheet } from '@/features/topic/components/duel-sheet'
import { TopicPickerSheet } from '@/features/topics/components/topic-picker-sheet'
import { t, useT } from '@/lib/i18n'
import { readServerNow } from '@/lib/realtime/server-clock'
import { SortSheet } from '@/shared/components/sort-sheet'
import { router } from '@/shared/navigation/router'
import { playerAvatar } from '@/shared/utils/avatar'
import { feedFooterProps, pagedQuery } from '@/shared/utils/paging'
import { useAcceptedChallengeStore } from '../accepted-challenge'
import { duration } from '../lib/duration'
import { errorText, toastError } from '@/lib/errors'

const GUTTER = tokens.space[5]
const TABS = (): readonly { value: ChallengesTab; label: string }[] => [
  { value: 'received', label: t('challenges.received') },
  { value: 'sent', label: t('challenges.sent') },
  { value: 'rooms', label: t('challenges.rooms') },
]

const PAGE = { flexGrow: 1, gap: tokens.space[6], paddingHorizontal: GUTTER, paddingTop: tokens.space[4], paddingBottom: tokens.space[7] }

function Loading() {
  const t = useT()
  return (
    <View accessibilityLabel={t('home.loading')} style={{ gap: tokens.space[3], paddingHorizontal: GUTTER, paddingTop: tokens.space[2] }}>
      {[0, 1, 2, 3].map((index) => (
        <Skeleton key={index} shape="card" style={{ height: 112 }} />
      ))}
    </View>
  )
}

const openRoom = (roomId: string) => router.push({ pathname: '/room/[roomId]', params: { roomId } })

/** Délai avant la prochaine relance d'un défi envoyé (`remindableAt` du serveur), 0 si elle est possible. */
const remindDelay = (challenge: ChallengeItem, now: number) => (challenge.remindableAt ? Math.max(0, Date.parse(challenge.remindableAt) - now) : 0)

type ChallengeActions = {
  accept: ReturnType<typeof useAcceptChallenge>
  decline: ReturnType<typeof useDeclineChallenge>
  cancel: ReturnType<typeof useCancelChallenge>
  remind: ReturnType<typeof useRemindChallenge>
}

/** Un défi : le joueur, le sujet et le délai, puis deux actions. */
function ChallengeRow({
  challenge,
  kind,
  last,
  now,
  actions: { accept, decline, cancel, remind },
  decliningAll = false,
}: {
  challenge: ChallengeItem
  kind: 'received' | 'sent'
  last: boolean
  now: number
  actions: ChallengeActions
  /** « Tout refuser » en cours : la ligne attend sans tourner. */
  decliningAll?: boolean
}) {
  const t = useT()
  const openPlayer = useOpenPlayer()
  const follow = useAcceptedChallengeStore((state) => state.follow)
  const { challengeId, opponent, topic } = challenge
  const path = { challengeId }
  const status =
    kind === 'received'
      ? t('challenges.expiresIn', { duration: duration(Date.parse(challenge.expiresAt) - now) })
      : t('challenges.waiting', { duration: duration(now - Date.parse(challenge.issuedAt)) })
  const remindIn = remindDelay(challenge, now)
  const pendingFor = (mutation: { isPending: boolean; variables?: { path: { challengeId: string } } }) =>
    mutation.isPending && mutation.variables?.path.challengeId === challengeId
  // Accepter : le salon naît ensuite chez matchmaking ; il s'ouvre dès qu'il existe (`AcceptedChallengeRuntime`).
  const acceptChallenge = () =>
    accept.mutate({ path }, { onSuccess: () => follow(challengeId), onError: (error) => toastError(error, t('challenges.acceptError')) })
  return (
    <ChallengeListRow
      name={opponent.pseudonym}
      premium={opponent.premium}
      onPress={openPlayer(opponent.playerId)}
      src={playerAvatar(opponent)}
      sub={`${topic.name} · ${status}`}
      last={last}
      {...(kind === 'received'
        ? {
            primary: { label: t('challenges.accept'), loading: pendingFor(accept), disabled: accept.isPending || decliningAll, onPress: acceptChallenge },
            secondary: {
              label: t('challenges.decline'),
              disabled: decline.isPending || decliningAll,
              loading: !decliningAll && pendingFor(decline),
              onPress: () => decline.mutate({ path }, { onError: (error) => toastError(error, t('challenges.declineError')) }),
            },
          }
        : {
            primaryVariant: 'tinted' as const,
            // Relance au plus toutes les 10 min (`defis.md` § 5) : le décompte s'affiche dans le bouton.
            primary: {
              label: remindIn > 0 ? t('challenges.remindIn', { duration: duration(remindIn) }) : t('challenges.remind'),
              loading: pendingFor(remind),
              disabled: remindIn > 0 || remind.isPending,
              onPress: () =>
                remind.mutate(
                  { path },
                  {
                    onSuccess: () => toast.success(t('challenges.reminded')),
                    onError: (error) => toastError(error, t('challenges.remindError')),
                  },
                ),
            },
            secondary: {
              label: t('topic.cancel'),
              disabled: cancel.isPending,
              loading: pendingFor(cancel),
              onPress: () => cancel.mutate({ path }, { onError: (error) => toastError(error, t('challenges.cancelError')) }),
            },
          })}
    />
  )
}

/** Un salon qui attend les joueurs : ouvre le salon. */
function SalonRow({ room, last, now }: { room: RoomItem; last: boolean; now: number }) {
  const t = useT()
  const opponent = room.opponent ? t('challenges.roomWith', { name: room.opponent.pseudonym }) : t('challenges.roomWaiting')
  const who = room.origin === 'REMATCH' ? `${t('result.rematch')} · ${opponent}` : opponent
  return (
    <ListRow
      icon={room.origin === 'SHARED' ? DoorOpenIcon : SwordIcon}
      label={room.topic.name}
      sub={t('challenges.roomSub', { who, duration: duration(Date.parse(room.expiresAt) - now) })}
      control="chevron"
      onPress={() => openRoom(room.roomId)}
      last={last}
    />
  )
}

/**
 * Défis (`design/specs/screens/defis.md`) : barre « Défis » (cloche, Réglages), puis onglets Reçus / Envoyés / Salons
 * balayables comme l'Accueil (2026-11-14), leur nombre dans le libellé. Reçus (par défaut) : liste paginée et « Tout
 * refuser ». Une notification ouvre l'onglet voulu (`?tab=`). L'écran vient du serveur (`useChallengesScreen`), relu sur
 * ses signaux et au tiré.
 */
export function ChallengesScreen() {
  const t = useT()
  const [sort, setSort] = useState<ChallengeSort>(DEFAULT_CHALLENGE_SORT)
  const [sortOpen, setSortOpen] = useState(false)
  const screen = useChallengesScreen({ sort })
  const actions: ChallengeActions = { accept: useAcceptChallenge(), decline: useDeclineChallenge(), cancel: useCancelChallenge(), remind: useRemindChallenge() }
  const createRoom = useCreatePrivateRoom()
  // Onglet demandé par une notification : appliqué puis effacé, pour qu'une même demande rejoue plus tard. L'onglet vit
  // dans `TabsScrollView` (changer d'onglet ne rend pas l'écran) : la demande passe par `setIndex`, sans animation (l'écran
  // n'est pas encore affiché), et reste l'onglet de départ des onglets qui n'existent pas encore (chargement, aucun défi).
  const params = useLocalSearchParams<{ tab?: string }>()
  const tabsRef = useRef<CollapsibleTabsRef>(null)
  const requested = TABS().find((item) => item.value === params.tab)?.value
  const [initialTab, setInitialTab] = useState<ChallengesTab>(requested ?? 'received')
  if (requested && requested !== initialTab) setInitialTab(requested)
  useEffect(() => {
    const index = TABS().findIndex((item) => item.value === params.tab)
    if (index < 0) return
    tabsRef.current?.setIndex(index, { animated: false })
    router.setParams({ tab: undefined })
  }, [params.tab])
  const [pickerOpen, setPickerOpen] = useState(false)
  // Envoyés : un contact, puis le sujet du défi.
  const [contactsOpen, setContactsOpen] = useState(false)
  const [opponent, setOpponent] = useState<PlayerCard | null>(null)

  const first = screen.data?.pages[0]
  const received = contentOfPages(screen.data?.pages, (page) => page.received)
  const sent = first?.sent ?? []
  const challengeRooms = first?.challengeRooms ?? []
  const sharedRooms = first?.sharedRooms ?? []
  const counts: Record<ChallengesTab, number> = first?.counts ?? { received: 0, sent: 0, rooms: 0 }
  const receivedSource = pagedQuery(screen)
  const now = readServerNow()
  // Décompte des relances (10 min) : l'écran se re-rend toutes les 15 s tant qu'un défi envoyé attend sa relance, et
  // seulement s'il est affiché (les onglets restent montés). `useFocusEffect` plutôt que `useIsFocused` : gagner ou
  // perdre le focus ne rend pas l'écran.
  const remindPending = sent.some((challenge) => remindDelay(challenge, now) > 0)
  const [, setTick] = useState(0)
  useFocusEffect(
    useCallback(() => {
      if (!remindPending) return
      setTick((tick) => tick + 1)
      const timer = setInterval(() => setTick((tick) => tick + 1), 15_000)
      return () => clearInterval(timer)
    }, [remindPending]),
  )
  const loading = screen.isPending
  const failed = screen.isError
  const empty = !loading && !failed && counts.received + counts.sent + counts.rooms === 0

  // Les onglets passent la relecture telle quelle à `TabsScrollView`, qui la garde lui-même (`usePageRefresh`).
  const reload = () => screen.refetch()
  const { refreshing, refresh } = useGuardedRefresh(reload)
  // Tout refuser : un refus par défi reçu chargé, envoyés ensemble ; l'écran se relit sur `CHALLENGES`.
  const [decliningAll, setDecliningAll] = useState(false)
  const declineAll = () => {
    setDecliningAll(true)
    void Promise.all(received.map(({ challengeId }) => actions.decline.mutateAsync({ path: { challengeId } })))
      .catch((error) => toastError(error, t('challenges.declineError')))
      .finally(() => setDecliningAll(false))
  }

  const refuseAll = () =>
    showDialog({
      title: t('challenges.refuseAllTitle', { count: counts.received }),
      message: t('challenges.refuseAllText'),
      icon: LightningIcon,
      tone: 'danger',
      actions: [
        { label: t('challenges.refuseAll'), variant: 'filled', tone: 'destructive', onPress: declineAll },
        { label: t('topic.cancel'), variant: 'plain', tone: 'neutral' },
      ],
    })

  const row = (challenge: ChallengeItem, kind: 'received' | 'sent', index: number, total: number) => (
    <ChallengeRow
      key={challenge.challengeId}
      challenge={challenge}
      kind={kind}
      last={index === total - 1}
      now={now}
      actions={actions}
      decliningAll={decliningAll}
    />
  )

  const barActions = <NotificationButton />

  const overlay = (
    <>
      <SortSheet open={sortOpen} onClose={() => setSortOpen(false)} sorts={CHALLENGE_SORTS} value={sort} onChange={setSort} />
      <TopicPickerSheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={t('challenges.createRoom')}
        busy={createRoom.isPending}
        onPick={(topic) => {
          const closePicker = () => setPickerOpen(false)
          createRoom.mutate(topic.topicId, { onSuccess: closePicker, onLeave: closePicker })
        }}
      />
      <ContactPickerSheet open={contactsOpen} onClose={() => setContactsOpen(false)} onPick={setOpponent} />
      <ChallengePlayerSheet player={opponent} onClose={() => setOpponent(null)} onSent={() => setContactsOpen(false)} />
    </>
  )

  // Chargement, erreur ou aucun défi : un seul écran, sans onglets.
  if (loading || failed || empty)
    return (
      <Screen
        title={t('nav.challenges')}
        actions={barActions}
        onRefresh={reload}
        contentStyle={{ flexGrow: 1, paddingBottom: tokens.space[7] }}
        overlay={overlay}
      >
        {loading ? (
          <Loading />
        ) : failed ? (
          <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: GUTTER }}>
            <EmptyState
              icon={WarningCircleIcon}
              title={t('challenges.errorTitle')}
              description={errorText(screen.error)}
              action={
                <Button loading={refreshing} onPress={refresh}>
                  {t('callback.retry')}
                </Button>
              }
            />
          </View>
        ) : (
          <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: GUTTER }}>
            <EmptyState
              icon={LightningIcon}
              title={t('challenges.emptyTitle')}
              description={t('challenges.emptyText')}
              action={
                <View style={{ alignSelf: 'stretch', gap: tokens.space[3] }}>
                  <Button full loading={createRoom.isPending} onPress={() => setPickerOpen(true)}>
                    {t('challenges.createRoom')}
                  </Button>
                  <Button full variant="tinted" onPress={() => router.navigate('/social')}>
                    {t('challenges.challengeFollowed')}
                  </Button>
                </View>
              }
            />
          </View>
        )}
      </Screen>
    )

  const receivedPage = (
    <DragToLoadMore enabled={receivedSource.hasNextPage} loading={receivedSource.isFetchingNextPage} onLoadMore={() => receivedSource.fetchNextPage()}>
      <TabLoadMoreScrollView showsVerticalScrollIndicator={false} contentContainerStyle={PAGE}>
        {received.length === 0 ? (
          <EmptyState icon={LightningIcon} title={t('challenges.noReceived')} description={t('challenges.noReceivedText')} />
        ) : (
          <View style={{ gap: tokens.space[4] }}>
            <SectionHeader
              title={t('challenges.received')}
              action={
                <Button variant="plain" tone="destructive" size="S" loading={decliningAll} onPress={refuseAll}>
                  {t('challenges.refuseAll')}
                </Button>
              }
            />
            <ListSummary
              count={t(counts.received > 1 ? 'challenges.receivedMany' : 'challenges.receivedOne', { count: counts.received })}
              sort={t(CHALLENGE_SORTS.find(({ value }) => value === sort)?.label ?? 'challenges.sortExpiry')}
              onSort={() => setSortOpen(true)}
            />
            <ListGroup surface="surface">{received.map((challenge, index) => row(challenge, 'received', index, received.length))}</ListGroup>
            <FeedFooter {...feedFooterProps(receivedSource)} endLabel={t('challenges.receivedEnd')} />
          </View>
        )}
      </TabLoadMoreScrollView>
    </DragToLoadMore>
  )

  const sentPage = (
    <TabScrollView showsVerticalScrollIndicator={false} contentContainerStyle={PAGE}>
      {sent.length === 0 ? (
        <EmptyState icon={LightningIcon} title={t('challenges.noSent')} description={t('challenges.noSentText')} />
      ) : (
        <View style={{ gap: tokens.space[4] }}>
          <SectionHeader title={t('challenges.sent')} />
          <ListGroup surface="surface">{sent.map((challenge, index) => row(challenge, 'sent', index, sent.length))}</ListGroup>
        </View>
      )}
    </TabScrollView>
  )

  const roomsPage = (
    <TabScrollView showsVerticalScrollIndicator={false} contentContainerStyle={PAGE}>
      {counts.rooms === 0 ? (
        <EmptyState icon={DoorOpenIcon} title={t('challenges.noRoom')} description={t('challenges.noRoomText')} />
      ) : (
        <View style={{ gap: tokens.space[6] }}>
          {(
            [
              ['challenges.acceptedChallenges', challengeRooms],
              ['challenges.privateRooms', sharedRooms],
            ] as const
          ).map(([title, list]) =>
            list.length === 0 ? null : (
              <View key={title} style={{ gap: tokens.space[4] }}>
                <SectionHeader title={t(title)} />
                <ListGroup surface="surface">
                  {list.map((room, index) => (
                    <SalonRow key={room.roomId} room={room} last={index === list.length - 1} now={now} />
                  ))}
                </ListGroup>
              </View>
            ),
          )}
        </View>
      )}
    </TabScrollView>
  )

  const content: Record<ChallengesTab, ReactNode> = { received: receivedPage, sent: sentPage, rooms: roomsPage }

  return (
    <Screen scroll={false} title={t('nav.challenges')} actions={barActions} overlay={overlay}>
      <TabsScrollView
        label={t('nav.challenges')}
        tabsRef={tabsRef}
        initialValue={initialTab}
        onRefresh={reload}
        floating={(tab) =>
          tab === 'sent' ? (
            <FloatingButton icon={SwordIcon} onPress={() => setContactsOpen(true)}>
              {t('challenges.challengeFollowed')}
            </FloatingButton>
          ) : tab === 'rooms' ? (
            <FloatingButton icon={PlusIcon} loading={createRoom.isPending} onPress={() => setPickerOpen(true)}>
              {t('challenges.createRoom')}
            </FloatingButton>
          ) : null
        }
        // Le nom seul ; la pastille compte ce qui attend le joueur : les défis reçus, et les salons d'un défi accepté.
        pages={TABS().map((item) => ({
          value: item.value,
          label: item.label,
          badge: item.value === 'received' ? counts.received : item.value === 'rooms' ? challengeRooms.length : undefined,
          content: content[item.value],
        }))}
      />
    </Screen>
  )
}
