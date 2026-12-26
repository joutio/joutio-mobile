import { useBlockedPlayersScreen } from '@joutio/client/account'
import type { PlayerCard } from '@joutio/client/player'
import { contentOfPages } from '@joutio/client/core'
import { Button, EmptyState, FeedFooter, PlayerRow, ProhibitIcon, Skeleton, WarningCircleIcon } from '@/design-system'
import { useOpenPlayer } from '@/features/me'
import { useBlockPlayer } from '@/features/social/hooks/use-social'
import { useT } from '@/lib/i18n'
import { playerAvatar } from '@/shared/utils/avatar'
import { feedFooterProps, loadMoreOptions, pagedQuery } from '@/shared/utils/paging'
import { Group, SettingsFrame } from './settings-frame'
import { errorText } from '@/lib/errors'

/**
 * Joueurs bloqués (`reglages.md` § 1, Confidentialité et sécurité ; lab `reglages.tsx`) : un `PlayerRow` par joueur avec
 * « Débloquer », qui retire la ligne une fois accepté ; `EmptyState` quand la liste est vide. Les plus récents d'abord,
 * en pages (`BlockedPlayersScreen`).
 */
export function BlockedPlayersScreen() {
  const t = useT()
  const blocked = useBlockedPlayersScreen()
  const players = contentOfPages(blocked.data?.pages, (page) => page.players)
  const source = pagedQuery(blocked)
  return (
    <SettingsFrame title={t('privacy.blocked')} back={t('settings.privacyCategory')} loadMore={loadMoreOptions(source)}>
      {blocked.isPending ? (
        <Skeleton shape="row" style={{ height: 64 }} />
      ) : blocked.isError && !blocked.isFetchNextPageError ? (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('social.errorTitle')}
          description={errorText(blocked.error)}
          action={
            <Button loading={blocked.isRefetching} onPress={() => void blocked.refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : players.length === 0 ? (
        <EmptyState icon={ProhibitIcon} title={t('privacy.blockedEmpty')} description={t('privacy.blockedEmptyText')} />
      ) : (
        <>
          <Group footer={t('privacy.blockedFooter')}>
            {players.map(({ player }, index) => (
              <BlockedRow key={player.playerId} player={player} last={index === players.length - 1} />
            ))}
          </Group>
          <FeedFooter {...feedFooterProps(source)} endLabel={t('play.playersEnd')} />
        </>
      )}
    </SettingsFrame>
  )
}

function BlockedRow({ player, last }: { player: PlayerCard; last: boolean }) {
  const t = useT()
  const openPlayer = useOpenPlayer()
  const unblock = useBlockPlayer(player)
  return (
    <PlayerRow
      name={player.pseudonym}
      premium={player.premium}
      src={playerAvatar(player)}
      onPress={openPlayer(player.playerId)}
      cta={{ label: t('player.unblock'), onPress: () => void unblock.mutate(false), loading: unblock.isPending }}
      last={last}
    />
  )
}
