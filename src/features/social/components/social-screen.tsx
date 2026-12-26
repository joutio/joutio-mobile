import { NotificationButton } from '@/features/notifications/components/notification-button'
import { SettingsButton } from '@/features/settings/components/settings-button'
import { router } from '@/shared/navigation/router'
import { useMemo, useState } from 'react'
import { View } from 'react-native'
import {
  Button,
  Text,
  DragToLoadMore,
  EmptyState,
  FeedFooter,
  ListGroupCell,
  MobileTopBar,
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
import { useSocialScreen, type PlayerCard, type PlayerRowItem, type SocialTab } from '@joutio/client/player'
import { formatNumber } from '@/features/topic/lib/format'
import { presenceOf, presenceSub } from '../lib/presence'
import { ChallengePlayerSheet } from './challenge-player-sheet'
import { playerAvatar } from '@/shared/utils/avatar'
import { feedFooterProps, pagedQuery } from '@/shared/utils/paging'
import { useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'

const GUTTER = tokens.space[5]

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

/** Abonnements ou abonnés, les plus récemment suivis d'abord. Virtualisée : seules les lignes visibles sont montées. */
function PeopleList({
  list,
  direction,
  onOpen,
  onChallenge,
}: {
  list: ReturnType<typeof useSocialScreen>
  direction: SocialTab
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
  const first = list.data?.pages[0]
  const total = (following ? first?.following : first?.followers) ?? 0
  const many = total > 1
  const countKey = following ? (many ? 'social.followingMany' : 'social.followingOne') : many ? 'social.followerMany' : 'social.followerOne'

  const header = (
    <>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: tokens.space[3],
          paddingHorizontal: GUTTER,
          paddingBottom: tokens.space[4],
        }}
      >
        <Text variant="callout" color="muted">
          {list.data ? t(countKey, { count: formatNumber(total) }) : '…'}
        </Text>
      </View>
      {list.isPending ? (
        <View accessibilityLabel={t('home.loading')} style={{ gap: tokens.space[3], paddingHorizontal: GUTTER }}>
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} shape="row" style={{ height: 64 }} />
          ))}
        </View>
      ) : list.isError && !list.isFetchNextPageError ? (
        <View style={{ paddingHorizontal: GUTTER }}>
          <EmptyState
            icon={WarningCircleIcon}
            title={t('mobile.social.loadFailed')}
            description={errorText(list.error)}
            action={
              <Button style={{ alignSelf: 'center' }} loading={list.isRefetching} onPress={() => void list.refetch()}>
                {t('callback.retry')}
              </Button>
            }
          />
        </View>
      ) : players.length === 0 ? (
        <View style={{ paddingHorizontal: GUTTER }}>
          <EmptyState icon={UsersThreeIcon} title={emptyTitle} description={emptyDescription} />
        </View>
      ) : null}
    </>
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
        contentContainerStyle={{ paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }}
        ListHeaderComponent={header}
        renderItem={({ item, index }) => (
          <ListGroupCell surface="surface" first={index === 0} last={index === players.length - 1} style={{ marginHorizontal: GUTTER }}>
            <ContactRow row={item} last={index === players.length - 1} onOpen={onOpen} onChallenge={onChallenge} />
          </ListGroupCell>
        )}
        ListFooterComponent={
          players.length > 0 ? (
            <FeedFooter
              // Espace au-dessus du filet du pied (et non sous lui) : il ne colle pas à la liste.
              style={{ marginTop: tokens.space[4], marginHorizontal: GUTTER }}
              {...feedFooterProps(pagedQuery(list))}
              endLabel={t('play.playersEnd')}
            />
          ) : null
        }
      />
    </DragToLoadMore>
  )
}

/**
 * Annuaire Social (`social.md`) : abonnements / abonnés, les plus récemment suivis d'abord, et défi. La ligne ouvre la
 * fiche du joueur, l'épée ouvre le choix du sujet ; on suit depuis la fiche, pas depuis la liste.
 */
export function SocialScreen() {
  const t = useT()
  const [challenged, setChallenged] = useState<PlayerCard | null>(null)
  const following = useSocialScreen('FOLLOWING')
  const followers = useSocialScreen('FOLLOWERS')

  const openPlayer = (player: PlayerCard) => {
    router.push({ pathname: '/social/player/[id]', params: { id: player.playerId } })
  }

  return (
    <Screen
      scroll={false}
      header={
        <MobileTopBar
          title={t('nav.social')}
          right={
            <>
              <NotificationButton />
              <SettingsButton />
            </>
          }
        />
      }
    >
      <TabsScrollView
        label={t('play.contacts')}
        initialValue="following"
        onRefresh={() => Promise.all([following.refetch(), followers.refetch()])}
        pages={[
          {
            value: 'following',
            label: t('profile.following'),
            content: <PeopleList list={following} direction="FOLLOWING" onOpen={openPlayer} onChallenge={setChallenged} />,
          },
          {
            value: 'followers',
            label: t('topic.followers'),
            content: <PeopleList list={followers} direction="FOLLOWERS" onOpen={openPlayer} onChallenge={setChallenged} />,
          },
        ]}
      />
      <ChallengePlayerSheet player={challenged} onClose={() => setChallenged(null)} />
    </Screen>
  )
}
