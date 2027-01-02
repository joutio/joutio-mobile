import { CHALLENGE_SORTS, DEFAULT_CHALLENGE_SORT, type ChallengeSort } from '@joutio/client/game'
import { useState } from 'react'
import { View } from 'react-native'
import {
  Button,
  EmptyState,
  FeedFooter,
  LightningIcon,
  ListGroup,
  ListSummary,
  Screen,
  showDialog,
  Skeleton,
  SwordIcon,
  tokens,
  WarningCircleIcon,
} from '@/design-system'
import { errorText, toastError } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import { SortSheet } from '@/shared/components/sort-sheet'
import { router } from '@/shared/navigation/router'
import { feedFooterProps, loadMoreOptions, pagedQuery } from '@/shared/utils/paging'
import { useChallengeList } from '../hooks/use-challenge-list'
import { ChallengeRow } from './challenge-row'

/** Deux actions par ligne : la page est plus courte que celle des joueurs. */
const PAGE_SIZE = 10

/**
 * Tous les défis reçus (`social.md` § Page Défis reçus), poussés depuis l'onglet Défis : triés, paginés, et « Tout refuser » une
 * fois la liste parcourue, confirmé.
 */
export function ReceivedChallengesScreen() {
  const t = useT()
  const [sort, setSort] = useState<ChallengeSort>(DEFAULT_CHALLENGE_SORT)
  const [sortOpen, setSortOpen] = useState(false)
  const { screen, received, counts, actions, now } = useChallengeList({ sort, size: PAGE_SIZE })
  const total = counts?.received ?? 0
  const source = pagedQuery(screen, (page) => page.received)

  // Un refus par défi, envoyés ensemble ; l'écran se relit sur `CHALLENGES`.
  const [decliningAll, setDecliningAll] = useState(false)
  const declineAll = () => {
    setDecliningAll(true)
    void Promise.all(received.map(({ challengeId }) => actions.decline.mutateAsync({ path: { challengeId } })))
      .catch((error) => toastError(error, t('challenges.declineError')))
      .finally(() => setDecliningAll(false))
  }

  const refuseAll = () =>
    showDialog({
      title: t('challenges.refuseAllTitle', { count: total }),
      message: t('challenges.refuseAllText'),
      icon: LightningIcon,
      tone: 'danger',
      actions: [
        { label: t('challenges.refuseAll'), variant: 'filled', tone: 'destructive', onPress: declineAll },
        { label: t('topic.cancel'), variant: 'plain', tone: 'neutral' },
      ],
    })


  return (
    <Screen
      title={t('challenges.receivedTitle')}
      back={t('nav.social')}
      onBack={() => router.back()}
      onRefresh={() => screen.refetch()}
      loadMore={loadMoreOptions(source)}
      contentStyle={{ flexGrow: 1, gap: tokens.space[5], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }}
      overlay={<SortSheet open={sortOpen} onClose={() => setSortOpen(false)} sorts={CHALLENGE_SORTS} value={sort} onChange={setSort} />}
    >
      {screen.isPending ? (
        <View accessibilityLabel={t('common.loading')} style={{ gap: tokens.space[3] }}>
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} shape="card" style={{ height: 112 }} />
          ))}
        </View>
      ) : screen.isError && !screen.isFetchNextPageError ? (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('challenges.errorTitle')}
          description={errorText(screen.error)}
          action={
            <Button loading={screen.isRefetching} onPress={() => void screen.refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : received.length === 0 ? (
        <EmptyState icon={SwordIcon} title={t('challenges.noReceived')} />
      ) : (
        <>
          <ListSummary
            count={t(total > 1 ? 'challenges.receivedMany' : 'challenges.receivedOne', { count: total })}
            sort={t(CHALLENGE_SORTS.find(({ value }) => value === sort)?.label ?? 'challenges.sortExpiry')}
            onSort={() => setSortOpen(true)}
          />
          <ListGroup surface="surface">
            {received.map((challenge, index) => (
              <ChallengeRow key={challenge.challengeId} challenge={challenge} kind="received" last={index === received.length - 1} now={now} actions={actions} decliningAll={decliningAll} />
            ))}
          </ListGroup>
          <FeedFooter {...feedFooterProps(source)} endLabel={t('challenges.receivedEnd')} />
          {!screen.hasNextPage && (
            <Button variant="plain" tone="destructive" full loading={decliningAll} onPress={refuseAll}>
              {t('challenges.refuseAll')}
            </Button>
          )}
        </>
      )}
    </Screen>
  )
}
