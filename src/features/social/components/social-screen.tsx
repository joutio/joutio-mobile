import { NotificationButton } from '@/features/notifications/components/notification-button'
import { router } from '@/shared/navigation/router'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { View } from 'react-native'
import {
  Button,
  Chip,
  DragToLoadMore,
  EmptyState,
  FeedFooter,
  FloatingButton,
  ListGroup,
  ListGroupCell,
  ListRow,
  ListSummary,
  MagnifyingGlassIcon,
  PlayerRow,
  PlusIcon,
  Screen,
  Skeleton,
  SwordIcon,
  TabFlashList,
  TabScrollView,
  TabsScrollView,
  tokens,
  UsersThreeIcon,
  WarningCircleIcon,
} from '@/design-system'
import type { SocialSection } from '@joutio/client/account'
import { contentOfPages } from '@joutio/client/core'
import { openingSection } from '@joutio/client/game'
import { useShellScreen } from '@joutio/client/home'
import { presenceDot, presenceSub, DEFAULT_SOCIAL_SORT, MIN_SEARCH_LENGTH, SOCIAL_SORTS, useSocialScreen, type PlayerCard, type PlayerRowItem, type SocialSort, type SocialTab } from '@joutio/client/player'
import { formatNumber } from '@/features/topic/lib/format'
import { ChallengesTab, RoomsTab, useChallengeList } from '@/features/challenges'
import { useCreatePrivateRoom } from '@/features/play/hooks/use-play'
import { TopicPickerSheet } from '@/features/topics/components/topic-picker-sheet'
import { ChallengePlayerSheet } from './challenge-player-sheet'
import { playerAvatar } from '@/shared/utils/avatar'
import { feedFooterProps, pagedQuery } from '@/shared/utils/paging'
import { SortSheet } from '@/shared/components/sort-sheet'
import { GuestTab, useIsGuest } from '@/features/auth'
import { useT, type MessageKey } from '@/lib/i18n'
import { useDebounced } from '@/shared/hooks/use-debounced'
import { errorText } from '@/lib/errors'

const GUTTER = tokens.space[5]

const SECTIONS: readonly { value: SocialSection; label: MessageKey }[] = [
  { value: 'challenges', label: 'nav.challenges' },
  { value: 'rooms', label: 'challenges.rooms' },
  { value: 'players', label: 'social.players' },
]

/** Les puces de Joueurs : ce que chacune dit, vide ou comptée. */
const LISTS = {
  ALL: { label: 'social.all', one: 'social.playerOne', many: 'social.playerMany', emptyTitle: 'social.allEmptyTitle', emptyText: 'social.allEmptyText' },
  FOLLOWING: { label: 'social.following', one: 'social.followingOne', many: 'social.followingMany', emptyTitle: 'social.followingEmptyTitle', emptyText: 'social.followingEmptyText' },
  FOLLOWERS: { label: 'social.followers', one: 'social.followerOne', many: 'social.followerMany', emptyTitle: 'social.followersEmptyTitle', emptyText: 'social.followersEmptyText' },
} as const satisfies Record<SocialTab, Record<'label' | 'one' | 'many' | 'emptyTitle' | 'emptyText', MessageKey>>
const KINDS = Object.keys(LISTS) as SocialTab[]

/** Ligne de contact (`PlayerRowItem`) : la ligne ouvre la fiche, l'épée ouvre le choix du sujet. */
function ContactRow({
  row,
  last,
  onOpen,
  onChallenge,
}: {
  row: PlayerRowItem
  last: boolean
  onOpen: (player: PlayerCard) => void
  onChallenge: (player: PlayerCard) => void
}) {
  const t = useT()
  const { player, presence } = row
  return (
    <PlayerRow
      name={player.pseudonym}
      premium={player.premium}
      src={playerAvatar(player)}
      presence={presenceDot(presence)}
      sub={presenceSub(row, t)}
      last={last}
      ctaIcon={{ icon: SwordIcon, label: t('player.challenge'), onPress: () => onChallenge(player) }}
      onPress={() => onOpen(player)}
    />
  )
}

/** Les joueurs de la puce choisie, dans l'ordre choisi. Virtualisée : seules les lignes visibles sont montées. */
function PeopleList({
  list,
  kind,
  onKind,
  search,
  sort,
  onSort,
  onOpen,
  onChallenge,
}: {
  list: ReturnType<typeof useSocialScreen>
  kind: SocialTab
  onKind: (kind: SocialTab) => void
  /** Recherche posée. */
  search: string
  /** Libellé du tri choisi. */
  sort: string
  onSort: () => void
  onOpen: (player: PlayerCard) => void
  onChallenge: (player: PlayerCard) => void
}) {
  const t = useT()
  // Une référence par lecture : `extraData` fait rendre de nouveau les lignes visibles quand la liste change (coins et
  // filet de la dernière ligne après une page de plus), et seulement alors.
  const players = useMemo(() => contentOfPages(list.data?.pages, (page) => page.players), [list.data])
  const total = list.data?.pages[0]?.players.totalElements ?? 0
  const texts = LISTS[kind]

  // La recherche de l'écran s'arrête à ses listes : le pont vers la recherche globale, une fois tout parcouru.
  const bridge = search.length >= MIN_SEARCH_LENGTH && (
    <ListGroup surface="surface" style={{ marginHorizontal: GUTTER }}>
      <ListRow icon={MagnifyingGlassIcon} label={t('search.everywhere', { query: search })} onPress={() => router.push({ pathname: '/social/search', params: { q: search } })} last />
    </ListGroup>
  )

  const header = (
    <>
      <View style={{ flexDirection: 'row', gap: tokens.space[3], paddingHorizontal: GUTTER, paddingBottom: tokens.space[4] }}>
        {KINDS.map((value) => (
          <Chip key={value} selected={kind === value} onPress={() => onKind(value)}>
            {t(LISTS[value].label)}
          </Chip>
        ))}
      </View>
      {players.length > 0 && (
        <ListSummary
          style={{ paddingHorizontal: GUTTER, paddingBottom: tokens.space[4] }}
          count={t(total > 1 ? texts.many : texts.one, { count: formatNumber(total) })}
          sort={sort}
          onSort={onSort}
        />
      )}
      {list.isPending ? (
        <View accessibilityLabel={t('home.loading')} style={{ gap: tokens.space[3], paddingHorizontal: GUTTER }}>
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} shape="row" style={{ height: 64 }} />
          ))}
        </View>
      ) : null}
    </>
  )

  const emptyState = list.isPending ? null : list.isError && !list.isFetchNextPageError ? (
    <EmptyState
      style={{ paddingHorizontal: GUTTER }}
      icon={WarningCircleIcon}
      title={t('social.errorTitle')}
      description={errorText(list.error)}
      action={
        <Button loading={list.isRefetching} onPress={() => void list.refetch()}>
          {t('callback.retry')}
        </Button>
      }
    />
  ) : (
    <EmptyState
      style={{ paddingHorizontal: GUTTER }}
      icon={search ? MagnifyingGlassIcon : UsersThreeIcon}
      title={search ? t('social.noPlayer') : t(texts.emptyTitle)}
      description={search ? t('social.noPlayerText') : t(texts.emptyText)}
    />
  )

  return (
    <DragToLoadMore enabled={Boolean(list.hasNextPage) && !list.isFetchNextPageError} loading={list.isFetchingNextPage} onLoadMore={() => list.fetchNextPage()}>
      <TabFlashList
        data={list.isPending || (list.isError && !list.isFetchNextPageError) ? [] : players}
        keyExtractor={(row) => row.player.playerId}
        extraData={players}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }}
        ListHeaderComponent={header}
        ListEmptyComponent={emptyState}
        renderItem={({ item, index }) => (
          <ListGroupCell surface="surface" first={index === 0} last={index === players.length - 1} style={{ marginHorizontal: GUTTER }}>
            <ContactRow row={item} last={index === players.length - 1} onOpen={onOpen} onChallenge={onChallenge} />
          </ListGroupCell>
        )}
        ListFooterComponent={
          players.length > 0 || (bridge && list.isSuccess) ? (
            // Espace au-dessus du filet du pied (et non sous lui) : il ne colle pas à la liste.
            <View style={{ gap: tokens.space[4], marginTop: tokens.space[4] }}>
              {!list.hasNextPage && bridge}
              {players.length > 0 && <FeedFooter style={{ marginHorizontal: GUTTER }} {...feedFooterProps(pagedQuery(list, (page) => page.players))} endLabel={t('play.playersEnd')} />}
            </View>
          ) : null
        }
      />
    </DragToLoadMore>
  )
}

/** Défis et Salons tant que leur lecture n'a pas abouti. */
function Unread({ section, screen }: { section: 'challenges' | 'rooms'; screen: ReturnType<typeof useChallengeList>['screen'] }) {
  const t = useT()
  return (
    <TabScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, gap: tokens.space[3], paddingHorizontal: GUTTER, paddingTop: tokens.space[2] }}>
      {screen.isPending ? (
        <View accessibilityLabel={t('common.loading')} style={{ gap: tokens.space[3] }}>
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} shape="card" style={{ height: 112 }} />
          ))}
        </View>
      ) : (
        <EmptyState
          icon={WarningCircleIcon}
          title={t(section === 'rooms' ? 'challenges.roomsErrorTitle' : 'challenges.errorTitle')}
          description={errorText(screen.error)}
          action={
            <Button loading={screen.isRefetching} onPress={() => void screen.refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      )}
    </TabScrollView>
  )
}

/**
 * Social (`design/specs/screens/social.md`) : Défis, Salons et Joueurs. Il s'ouvre où quelque chose attend le joueur
 * (`openingSection`), puis l'onglet ne change plus tout seul ; une notification demande le sien (`?tab=`). Joueurs : tous,
 * abonnements ou abonnés, en ligne d'abord ou par date, recherche par pseudonyme, et défi par l'épée de chaque ligne.
 */
export function SocialScreen() {
  return useIsGuest() ? <GuestTab tab="social" /> : <PlayerSocial />
}

function PlayerSocial() {
  const t = useT()
  const challenges = useChallengeList()
  const waiting = useShellScreen().data?.challengesBadge
  const [opened, setOpened] = useState<SocialSection | null>(null)
  const first = challenges.screen.data?.pages[0]
  if (!opened && first) setOpened(openingSection(first))
  // Onglet demandé par une notification : appliqué puis effacé, pour qu'une même demande rejoue plus tard.
  const params = useLocalSearchParams<{ tab?: string }>()
  const requested = SECTIONS.find(({ value }) => value === params.tab)?.value
  const [asked, setAsked] = useState<SocialSection | null>(requested ?? null)
  useEffect(() => {
    if (!requested) return
    setAsked(requested)
    router.setParams({ tab: undefined })
  }, [requested])
  // L'écran tient l'onglet : la loupe n'est que sur Joueurs. Avant la lecture, la pastille dit déjà si quelque chose attend.
  const section = asked ?? opened ?? (waiting === 0 ? 'players' : 'challenges')

  const [kind, setKind] = useState<SocialTab>('ALL')
  const [sort, setSort] = useState<SocialSort>(DEFAULT_SOCIAL_SORT)
  const [sortOpen, setSortOpen] = useState(false)
  const [query, setQuery] = useState('')
  const search = useDebounced(query.trim())
  const players = useSocialScreen(kind, { q: search, sort, enabled: section === 'players' })

  const createRoom = useCreatePrivateRoom()
  const [roomOpen, setRoomOpen] = useState(false)
  const [challenged, setChallenged] = useState<PlayerCard | null>(null)

  const openPlayer = (player: PlayerCard) => {
    router.push({ pathname: '/social/player/[id]', params: { id: player.playerId } })
  }
  const { screen, counts, challengeRooms, sharedRooms } = challenges
  const ready = !screen.isPending && !(screen.isError && !screen.isFetchNextPageError)
  const badges: Partial<Record<SocialSection, number>> = { challenges: counts?.received, rooms: challengeRooms.length }
  const content: Record<SocialSection, ReactNode> = {
    challenges: ready ? <ChallengesTab list={challenges} onPlayers={() => setAsked('players')} /> : <Unread section="challenges" screen={screen} />,
    rooms: ready ? <RoomsTab list={challenges} creating={createRoom.isPending} onCreate={() => setRoomOpen(true)} /> : <Unread section="rooms" screen={screen} />,
    players: (
      <PeopleList
        list={players}
        kind={kind}
        onKind={setKind}
        search={search}
        sort={t(SOCIAL_SORTS.find(({ value }) => value === sort)?.label ?? 'social.sortPresence')}
        onSort={() => setSortOpen(true)}
        onOpen={openPlayer}
        onChallenge={setChallenged}
      />
    ),
  }

  return (
    <Screen
      scroll={false}
      title={t('nav.social')}
      actions={<NotificationButton />}
      search={section === 'players' ? { value: query, onChange: setQuery, placeholder: t('social.search'), label: t('social.search') } : undefined}
    >
      <TabsScrollView
        label={t('nav.social')}
        value={section}
        onChange={setAsked}
        onRefresh={() => (section === 'players' ? players.refetch() : screen.refetch())}
        floating={
          // L'état vide porte déjà l'action.
          section === 'rooms' && ready && challengeRooms.length + sharedRooms.length > 0 ? (
            <FloatingButton icon={PlusIcon} loading={createRoom.isPending} onPress={() => setRoomOpen(true)}>
              {t('challenges.createRoom')}
            </FloatingButton>
          ) : null
        }
        pages={SECTIONS.map(({ value, label }) => ({ value, label: t(label), badge: badges[value], content: content[value] }))}
      />
      <SortSheet open={sortOpen} onClose={() => setSortOpen(false)} sorts={SOCIAL_SORTS} value={sort} onChange={setSort} />
      <TopicPickerSheet
        open={roomOpen}
        onClose={() => setRoomOpen(false)}
        title={t('challenges.createRoom')}
        busy={createRoom.isPending}
        onPick={(topic) => {
          const closePicker = () => setRoomOpen(false)
          createRoom.mutate(topic.topicId, { onSuccess: closePicker, onLeave: closePicker })
        }}
      />
      <ChallengePlayerSheet player={challenged} onClose={() => setChallenged(null)} />
    </Screen>
  )
}
