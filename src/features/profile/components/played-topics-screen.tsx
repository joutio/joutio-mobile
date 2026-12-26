import { router } from '@/shared/navigation/router'
import { View } from 'react-native'
import {
  Button,
  ChartLineUpIcon,
  CrownSimpleIcon,
  EmptyState,
  FeedFooter,
  ListGroup,
  MobileTopBar,
  Screen,
  Skeleton,
  Text,
  tokens,
  TopicRow,
  WarningCircleIcon,
} from '@/design-system'
import { usePremiumSheet } from '@/features/premium/premium-store'
import { openTopic } from '@/features/topic'
import { formatNumber, tierLabel } from '@/features/topic/lib/format'
import { contentOfPages } from '@joutio/client/core'
import { usePlayedTopicsScreen } from '@joutio/client/player'
import { feedFooterProps, loadMoreOptions, pagedQuery } from '@/shared/utils/paging'
import { t, useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'

const gamesLabel = (games: number) => t(games > 1 ? 'profile.gamesMany' : 'profile.gamesOne', { count: formatNumber(games) })

/**
 * Sujets joués (`profil.md`), ouverte par « Tout voir » : chaque sujet joué avec son nombre de parties, son palier de
 * maîtrise et son XP, les plus joués d'abord (pages du serveur), puis l'encart Premium. Un sujet ouvre sa fiche ; un
 * sujet disparu reste listé, sans fiche.
 */
export function PlayedTopicsScreen() {
  const t = useT()
  const topics = usePlayedTopicsScreen()
  const showPremium = usePremiumSheet((state) => state.show)
  const shown = contentOfPages(topics.data?.pages, (page) => page)
  const source = pagedQuery(topics)

  const content = () => {
    if (topics.isPending)
      return (
        <View style={{ gap: tokens.space[3] }}>
          <Skeleton shape="row" />
          <Skeleton shape="row" />
          <Skeleton shape="row" />
        </View>
      )
    if (topics.isError && !topics.isFetchNextPageError)
      return (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('profile.topicsError')}
          description={errorText(topics.error)}
          action={
            <Button style={{ alignSelf: 'center' }} loading={topics.isRefetching} onPress={() => void topics.refetch()}>
              {t('callback.retry')}
            </Button>
          }
        />
      )
    if (shown.length === 0) return <EmptyState icon={ChartLineUpIcon} title={t('profile.noTopicsTitle')} description={t('mobile.profile.noPlayedTopicText')} />
    return (
      <>
        <ListGroup surface="surface">
          {shown.map((played, index) => {
            const { topic } = played
            return (
              <TopicRow
                key={played.topicId}
                title={topic?.name ?? t('common.topicGone')}
                official={topic?.official ?? false}
                category={topic?.category ?? 'GENERAL'}
                pictogram={topic?.pictogramUrl ?? undefined}
                image={topic?.bannerUrl ?? undefined}
                sub={t('profile.topicSub', { games: gamesLabel(played.games), tier: tierLabel(played.tier), xp: formatNumber(played.xp) })}
                onPress={topic ? () => openTopic('profile', topic) : undefined}
                last={index === shown.length - 1}
              />
            )
          })}
        </ListGroup>
        <FeedFooter {...feedFooterProps(source)} endLabel={t('profile.topicsEnd')} />
        <View style={{ gap: tokens.space[3] }}>
          <Text variant="caption" color="muted" align="center">
            {t('mobile.profile.premiumStats')}
          </Text>
          <Button full variant="tinted" icon={CrownSimpleIcon} onPress={() => showPremium()}>
            {t('profile.discoverPremium')}
          </Button>
        </View>
      </>
    )
  }

  return (
    <Screen
      header={<MobileTopBar variant="inline" back={t('nav.profile')} onBack={() => router.back()} title={t('profile.playedTopics')} />}
      loadMore={loadMoreOptions(source)}
      onRefresh={() => topics.refetch()}
      contentStyle={{ gap: tokens.space[4], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[1], paddingBottom: tokens.space[7] }}
    >
      {content()}
    </Screen>
  )
}
