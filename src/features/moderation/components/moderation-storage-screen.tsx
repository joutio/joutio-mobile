import { contentOfPages } from '@joutio/client/core'
import { staffMediaCount, staffMediaSize, staffStorage, useStaffMediaStats, useStaffMediaUsageScreen } from '@joutio/client/moderation'
import { useMemo } from 'react'
import { View } from 'react-native'
import {
  Button,
  EmptyState,
  FeedFooter,
  ListGroup,
  ListRow,
  Notice,
  PlayerRow,
  Screen,
  SectionHeader,
  Skeleton,
  tokens,
  UserIcon,
  WarningCircleIcon,
} from '@/design-system'
import { errorText } from '@/lib/errors'
import { useLanguage, useT } from '@/lib/i18n'
import { playerAvatar } from '@/shared/utils/avatar'
import { router } from '@/shared/navigation/router'
import { feedFooterProps, loadMoreOptions, pagedQuery } from '@/shared/utils/paging'

/** Modération › Stockage (`moderation.md` § 7) : ce qui occupe la place, par origine, puis par joueur. */
export function ModerationStorageScreen() {
  const t = useT()
  const language = useLanguage()
  const stats = useStaffMediaStats()
  const usage = useStaffMediaUsageScreen()
  const source = pagedQuery(usage)
  // Un envoi entre deux pages décale la suivante : une seule ligne par joueur.
  const players = useMemo(() => [...new Map(contentOfPages(usage.data?.pages, (page) => page).map((item) => [item.playerId, item])).values()], [usage.data])
  // Un échec de chargement ou de rafraîchissement remplace la page ; seul l'échec de la page suivante la garde.
  const failed = stats.isError ? stats : usage.isError && !usage.isFetchNextPageError ? usage : undefined
  const refresh = () => Promise.all([stats.refetch(), usage.refetch()])

  const content = () => {
    if (failed)
      return (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('moderation.storageError')}
          description={errorText(failed.error)}
          action={
            <Button style={{ alignSelf: 'center' }} loading={stats.isRefetching || usage.isRefetching} onPress={() => void refresh()}>
              {t('common.retry')}
            </Button>
          }
        />
      )
    if (!stats.data || usage.isPending)
      return (
        <View accessible accessibilityLabel={t('common.loading')} style={{ gap: tokens.space[4] }}>
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} shape="row" />
          ))}
        </View>
      )
    const { origins, total, purge } = staffStorage(stats.data, t, language)
    return (
      <>
        {stats.data.truncated && <Notice tone="warning" title={t('moderation.storageTruncated')} message={t('moderation.storageTruncatedText')} />}
        <ListGroup surface="surface">
          {origins.map(({ origin, label, images, size }) => (
            <ListRow key={origin} label={label} sub={images} control="value" value={size} />
          ))}
          <ListRow label={t('moderation.storageTotal')} sub={total.images} control="value" value={total.size} strong last />
        </ListGroup>
        {purge && (
          <ListGroup surface="surface">
            <ListRow label={t('moderation.storageToPurge')} sub={purge} control="chevron" onPress={() => router.push('/moderation/media')} last />
          </ListGroup>
        )}
        {players.length > 0 && (
          <View style={{ gap: tokens.space[4] }}>
            <SectionHeader title={t('moderation.storageByPlayer')} />
            <ListGroup surface="surface">
              {players.map(({ playerId, player, images, bytes }, index) => {
                const sub = staffMediaCount(images, t, language)
                const size = staffMediaSize(bytes, t, language)
                const last = index === players.length - 1
                return player ? (
                  <PlayerRow
                    key={playerId}
                    name={player.pseudonym}
                    premium={player.premium}
                    src={playerAvatar(player)}
                    sub={sub}
                    trail={size}
                    chevron
                    last={last}
                    onPress={() => router.push({ pathname: '/moderation/players/[userId]', params: { userId: playerId } })}
                  />
                ) : (
                  <ListRow key={playerId} icon={UserIcon} label={t('moderation.reporterDeleted')} sub={sub} control="value" value={size} last={last} />
                )
              })}
            </ListGroup>
            <FeedFooter {...feedFooterProps(source)} endLabel={t('moderation.storageEnd')} />
          </View>
        )}
      </>
    )
  }

  return (
    <Screen
      title={t('moderation.storage')}
      back={t('moderation.title')}
      onBack={() => router.back()}
      onRefresh={refresh}
      loadMore={loadMoreOptions(source)}
      contentStyle={{ flexGrow: 1, gap: tokens.space[6], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[7] }}
    >
      {content()}
    </Screen>
  )
}
