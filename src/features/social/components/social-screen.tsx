import { NotificationButton } from '@/features/notifications/components/notification-button'
import { router } from '@/shared/navigation/router'
import { useMemo, useState } from 'react'
import { View } from 'react-native'
import {
  Button,
  DragToLoadMore,
  EmptyState,
  FeedFooter,
  ListGroup,
  ListGroupCell,
  ListRow,
  ListSummary,
  MagnifyingGlassIcon,
  PlayerRow,
  Screen,
  Skeleton,
  SwordIcon,
  TabFlashList,
  TabsScrollView,
  tokens,
  UsersThreeIcon,
  WarningCircleIcon,
} from '@/design-system'
import { contentOfPages } from '@joutio/client/core'
import { MIN_SEARCH_LENGTH, useSocialScreen, type PlayerCard, type PlayerRowItem, type SocialSort, type SocialTab } from '@joutio/client/player'
import { formatNumber } from '@/features/topic/lib/format'
import { presenceOf, presenceSub } from '../lib/presence'
import { ChallengePlayerSheet } from './challenge-player-sheet'
import { playerAvatar } from '@/shared/utils/avatar'
import { feedFooterProps, pagedQuery } from '@/shared/utils/paging'
import { SortSheet, type SortOption } from '@/shared/components/sort-sheet'
import { useT } from '@/lib/i18n'
import { useDebounced } from '@/shared/hooks/use-debounced'
import { errorText } from '@/lib/errors'

const GUTTER = tokens.space[5]

const SORTS: readonly SortOption<SocialSort>[] = [
  { value: 'RECENT', label: 'social.sortRecent' },
  { value: 'OLDEST', label: 'social.sortOldest' },
]

/** Ligne de contact (`PlayerRowItem`) : la ligne ouvre la fiche, l'épée ouvre le choix du sujet. */
function ContactRow({
  row: { player, presence },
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
  return (
    <PlayerRow
      name={player.pseudonym}
      premium={player.premium}
      src={playerAvatar(player)}
      presence={presenceOf(presence)}
      sub={presenceSub(presence)}
      last={last}
      ctaIcon={{ icon: SwordIcon, label: t('player.challenge'), onPress: () => onChallenge(player) }}
      onPress={() => onOpen(player)}
    />
  )
}

/** Abonnements ou abonnés, dans l'ordre choisi. Virtualisée : seules les lignes visibles sont montées. */
function PeopleList({
  list,
  direction,
  search,
  sort,
  onSort,
  onOpen,
  onChallenge,
}: {
  list: ReturnType<typeof useSocialScreen>
  direction: SocialTab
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
  const following = direction === 'FOLLOWING'
  const emptyTitle = following ? t('social.followingEmptyTitle') : t('social.followersEmptyTitle')
  const emptyDescription = following ? t('social.followingEmptyText') : t('social.followersEmptyText')
  const total = list.data?.pages[0]?.players.totalElements ?? 0
  const many = total > 1
  const countKey = following ? (many ? 'social.followingMany' : 'social.followingOne') : many ? 'social.followerMany' : 'social.followerOne'

  // La recherche de l'écran s'arrête à ses listes : le pont vers la recherche globale, une fois tout parcouru.
  const bridge = search.length >= MIN_SEARCH_LENGTH && (
    <ListGroup surface="surface" style={{ marginHorizontal: GUTTER }}>
      <ListRow icon={MagnifyingGlassIcon} label={t('search.everywhere', { query: search })} onPress={() => router.push({ pathname: '/social/search', params: { q: search } })} last />
    </ListGroup>
  )

  const header = (
    <>
      {players.length > 0 && (
        <ListSummary
          style={{ paddingHorizontal: GUTTER, paddingBottom: tokens.space[4] }}
          count={t(countKey, { count: formatNumber(total) })}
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
      title={t('mobile.social.loadFailed')}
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
      title={search ? t('social.noPlayer') : emptyTitle}
      description={search ? t('social.noPlayerText') : emptyDescription}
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
              {players.length > 0 && <FeedFooter style={{ marginHorizontal: GUTTER }} {...feedFooterProps(pagedQuery(list))} endLabel={t('play.playersEnd')} />}
            </View>
          ) : null
        }
      />
    </DragToLoadMore>
  )
}

/**
 * Annuaire Social (`social.md`) : abonnements / abonnés, les plus récemment suivis d'abord ou l'inverse, recherche par pseudonyme dans les deux, et défi. La
 * ligne ouvre la fiche du joueur, l'épée ouvre le choix du sujet ; on suit depuis la fiche, pas depuis la liste.
 */
export function SocialScreen() {
  const t = useT()
  const [challenged, setChallenged] = useState<PlayerCard | null>(null)
  const [sort, setSort] = useState<SocialSort>('RECENT')
  const [sortOpen, setSortOpen] = useState(false)
  const [query, setQuery] = useState('')
  const search = useDebounced(query.trim())
  const following = useSocialScreen('FOLLOWING', { q: search, sort })
  const followers = useSocialScreen('FOLLOWERS', { q: search, sort })
  const sorting = {
    search,
    sort: t(sort === 'OLDEST' ? 'social.sortOldest' : 'social.sortRecent'), onSort: () => setSortOpen(true) }

  const openPlayer = (player: PlayerCard) => {
    router.push({ pathname: '/social/player/[id]', params: { id: player.playerId } })
  }

  return (
    <Screen scroll={false} title={t('nav.social')} actions={<NotificationButton />} search={{ value: query, onChange: setQuery, placeholder: t('social.search'), label: t('social.search') }}>
      <TabsScrollView
        label={t('play.contacts')}
        initialValue="following"
        onRefresh={() => Promise.all([following.refetch(), followers.refetch()])}
        pages={[
          {
            value: 'following',
            label: t('profile.following'),
            content: <PeopleList list={following} direction="FOLLOWING" {...sorting} onOpen={openPlayer} onChallenge={setChallenged} />,
          },
          {
            value: 'followers',
            label: t('topic.followers'),
            content: <PeopleList list={followers} direction="FOLLOWERS" {...sorting} onOpen={openPlayer} onChallenge={setChallenged} />,
          },
        ]}
      />
      <SortSheet open={sortOpen} onClose={() => setSortOpen(false)} sorts={SORTS} value={sort} onChange={setSort} />
      <ChallengePlayerSheet player={challenged} onClose={() => setChallenged(null)} />
    </Screen>
  )
}
