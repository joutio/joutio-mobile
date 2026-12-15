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
import { usePlayerIdentity } from '@/features/me'
import { useContactCard, useContacts } from '@joutio/client/social'
import { useSessionUserId } from '@/features/auth'
import { formatNumber } from '@/features/topic/lib/format'
import type { PlayerCardView } from '@joutio/client/profile'
import { tierOf } from '@/shared/utils/tier'
import { useMyProfile } from '../hooks/use-social'
import { presenceOf, presenceSub } from '../lib/presence'
import { ChallengePlayerSheet } from './challenge-player-sheet'
import { userAvatar } from '@/shared/utils/avatar'
import { feedFooterProps, pagedQuery } from '@/shared/utils/paging'
import { useT } from '@/lib/i18n'

const GUTTER = tokens.space[5]

type Direction = 'following' | 'followers'

/** Ligne de contact, composée des ressources du joueur : la ligne ouvre la fiche, l'épée ouvre le choix du sujet. */
function ContactRow({
  userId,
  last,
  onOpen,
  onChallenge,
}: {
  userId: string
  last: boolean
  onOpen: (player: PlayerCardView) => void
  onChallenge: (player: PlayerCardView) => void
}) {
  const t = useT()
  const identity = usePlayerIdentity()
  const player = useContactCard(userId, useSessionUserId()).data
  if (!player) return <Skeleton shape="row" style={{ height: 64 }} />
  return (
    <PlayerRow
      name={player.pseudonym}
      premium={identity.premium(player)}
      src={userAvatar(player)}
      tier={tierOf(player.rating)}
      presence={presenceOf(player.presence)}
      sub={presenceSub(player.presence)}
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
  list: ReturnType<typeof useContacts>
  direction: Direction
  onOpen: (player: PlayerCardView) => void
  onChallenge: (player: PlayerCardView) => void
}) {
  const t = useT()
  // Une référence par lecture : `extraData` fait rendre de nouveau les lignes visibles quand la liste change (coins et
  // filet de la dernière ligne après une page de plus), et seulement alors.
  const players = useMemo(() => (list.data?.pages ?? []).flatMap((page) => page.content), [list.data])
  const emptyTitle = direction === 'following' ? t('social.followingEmptyTitle') : t('social.followersEmptyTitle')
  const emptyDescription = direction === 'following' ? t('social.followingEmptyText') : t('social.followersEmptyText')
  const total = (list.data?.pages ?? [])[0]?.totalElements ?? 0
  const many = total > 1
  const countKey = direction === 'following' ? (many ? 'social.followingMany' : 'social.followingOne') : many ? 'social.followerMany' : 'social.followerOne'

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
      ) : list.isError ? (
        <View style={{ paddingHorizontal: GUTTER }}>
          <EmptyState
            icon={WarningCircleIcon}
            title={t('mobile.social.loadFailed')}
            description={t('home.errorText')}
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
        data={list.isPending || list.isError ? [] : players}
        keyExtractor={(playerId) => playerId}
        extraData={players}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }}
        ListHeaderComponent={header}
        renderItem={({ item, index }) => (
          <ListGroupCell surface="surface" first={index === 0} last={index === players.length - 1} style={{ marginHorizontal: GUTTER }}>
            <ContactRow userId={item} last={index === players.length - 1} onOpen={onOpen} onChallenge={onChallenge} />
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
  const myProfile = useMyProfile(true)
  const [challenged, setChallenged] = useState<PlayerCardView | null>(null)

  const userId = useSessionUserId()
  const following = useContacts({ userId, direction: 'following' })
  const followers = useContacts({ userId, direction: 'followers' })

  const openPlayer = (player: PlayerCardView) => {
    router.push({ pathname: '/social/player/[id]', params: { id: player.userId } })
  }

  return (
    <Screen
      inTabs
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
        onRefresh={() => Promise.all([following.refetch(), followers.refetch(), myProfile.refetch()])}
        pages={[
          {
            value: 'following',
            label: t('profile.following'),
            content: <PeopleList list={following} direction="following" onOpen={openPlayer} onChallenge={setChallenged} />,
          },
          {
            value: 'followers',
            label: t('topic.followers'),
            content: <PeopleList list={followers} direction="followers" onOpen={openPlayer} onChallenge={setChallenged} />,
          },
        ]}
      />
      <ChallengePlayerSheet player={challenged} onClose={() => setChallenged(null)} />
    </Screen>
  )
}
