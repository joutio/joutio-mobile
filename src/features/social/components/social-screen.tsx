import { NotificationButton } from '@/features/notifications/components/notification-button'
import { SettingsButton } from '@/features/settings/components/settings-button'
import { router } from '@/shared/navigation/router'
import { memo, useCallback, useState } from 'react'
import { View } from 'react-native'
import {
  Button,
  Text,
  DragToLoadMore,
  EmptyState,
  FeedFooter,
  ListGroup,
  MobileTopBar,
  PlayerRow,
  Screen,
  Skeleton,
  SwordIcon,
  TabLoadMoreScrollView,
  TabsScrollView,
  tokens,
  useTabRefresh,
  UsersThreeIcon,
  WarningCircleIcon,
} from '@/design-system'
import { usePlayerIdentity } from '@/features/me'
import { useContactCard, useContacts } from '@joutio/client/social'
import { useSessionUserId } from '@/features/auth'
import { formatNumber } from '@/features/topic/lib/format'
import type { PlayerCardView } from '@joutio/client/profile'
import { tierOf } from '@/shared/utils/tier'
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

/** Abonnements ou abonnés, les plus récemment suivis d'abord. */
const PeopleList = memo(function PeopleList({
  direction,
  onOpen,
  onChallenge,
}: {
  direction: Direction
  onOpen: (player: PlayerCardView) => void
  onChallenge: (player: PlayerCardView) => void
}) {
  const t = useT()
  const userId = useSessionUserId()
  const list = useContacts({ userId, direction })
  useTabRefresh(`social-${direction}`, () => list.refetch())
  const players = (list.data?.pages ?? []).flatMap((page) => page.content)
  const emptyTitle = direction === 'following' ? t('social.followingEmptyTitle') : t('social.followersEmptyTitle')
  const emptyDescription = direction === 'following' ? t('social.followingEmptyText') : t('social.followersEmptyText')

  return (
    <DragToLoadMore enabled={Boolean(list.hasNextPage) && !list.isFetchNextPageError} loading={list.isFetchingNextPage} onLoadMore={() => list.fetchNextPage()}>
      <TabLoadMoreScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }}
      >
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
            {list.data
              ? (() => {
                  const total = (list.data?.pages ?? [])[0]?.totalElements ?? 0
                  const many = total > 1
                  const key =
                    direction === 'following' ? (many ? 'social.followingMany' : 'social.followingOne') : many ? 'social.followerMany' : 'social.followerOne'
                  return t(key, { count: formatNumber(total) })
                })()
              : '…'}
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
        ) : (
          <View style={{ paddingHorizontal: GUTTER }}>
            <ListGroup surface="surface">
              {players.map((playerId, index) => (
                <ContactRow key={playerId} userId={playerId} last={index === players.length - 1} onOpen={onOpen} onChallenge={onChallenge} />
              ))}
            </ListGroup>
            <FeedFooter
              // Espace au-dessus du filet du pied (et non sous lui) : il ne colle pas à la liste.
              style={{ marginTop: tokens.space[4] }}
              {...feedFooterProps(pagedQuery(list))}
              endLabel={t('play.playersEnd')}
            />
          </View>
        )}
      </TabLoadMoreScrollView>
    </DragToLoadMore>
  )
})

/**
 * Annuaire Social (`social.md`) : abonnements / abonnés, les plus récemment suivis d'abord, et défi. La ligne ouvre la
 * fiche du joueur, l'épée ouvre le choix du sujet ; on suit depuis la fiche, pas depuis la liste.
 */
export function SocialScreen() {
  const t = useT()
  const [challenged, setChallenged] = useState<PlayerCardView | null>(null)

  const openPlayer = useCallback((player: PlayerCardView) => {
    router.push({ pathname: '/social/player/[id]', params: { id: player.userId } })
  }, [])
  const challenge = useCallback((player: PlayerCardView) => setChallenged(player), [])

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
        pages={[
          {
            value: 'following',
            label: t('profile.following'),
            content: <PeopleList direction="following" onOpen={openPlayer} onChallenge={challenge} />,
          },
          {
            value: 'followers',
            label: t('topic.followers'),
            content: <PeopleList direction="followers" onOpen={openPlayer} onChallenge={challenge} />,
          },
        ]}
      />
      <ChallengePlayerSheet player={challenged} onClose={() => setChallenged(null)} />
    </Screen>
  )
}
