import { contentOfPages } from '@joutio/client/core'
import { playerReasonCountLabel, useStaffPlayerReportsScreen, useStaffPlayerScreen } from '@joutio/client/moderation'
import type { PlayerReportReason } from '@joutio/client/player'
import { useLocalSearchParams } from 'expo-router'
import { useMemo, useRef, useState } from 'react'
import { ScrollView, View, type ScrollViewInstance } from 'react-native'
import { Button, CheckCircleIcon, ChecksIcon, Chip, EmptyState, FeedFooter, ListGroup, ListRow, Screen, Segmented, Skeleton, tokens, WarningCircleIcon } from '@/design-system'
import { errorText } from '@/lib/errors'
import { useLanguage, useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { feedFooterProps, loadMoreOptions, pagedQuery } from '@/shared/utils/paging'
import { PlayerReports } from './player-reports'

type Tab = 'open' | 'closed'

/** Tous les signalements d'un joueur (`moderation.md` § 4) : à traiter ou traités, filtrés par motif. */
export function ModerationPlayerReportsScreen() {
  const t = useT()
  const language = useLanguage()
  const { userId, tab: startTab = 'open' } = useLocalSearchParams<{ userId: string; tab?: Tab }>()
  const [tab, setTab] = useState(startTab)
  const [reason, setReason] = useState<PlayerReportReason>()
  const scroller = useRef<ScrollViewInstance>(null)
  const file = useStaffPlayerScreen(userId).data
  const pseudonym = file?.profile?.player.pseudonym
  const closable = file?.actions.includes('CLOSE_REPORTS') ?? false
  const list = useStaffPlayerReportsScreen(userId, { closed: tab === 'closed', ...(reason && { reason }) })
  const source = pagedQuery(list)
  // Un échec de chargement ou de rafraîchissement remplace la liste ; seul l'échec de la page suivante la garde.
  const failed = list.isError && !list.isFetchNextPageError
  // Un signalement clos entre deux pages décale la suite : une seule carte par signalement.
  const reports = useMemo(
    () => [...new Map(contentOfPages(list.data?.pages, (page) => page.reports).map((item) => [item.report.reportId, item])).values()],
    [list.data],
  )
  const first = list.data?.pages[0]
  const reasons = first?.reasons ?? []
  const show = (nextTab: Tab, nextReason?: PlayerReportReason) => {
    setTab(nextTab)
    setReason(nextReason)
    scroller.current?.scrollTo({ y: 0, animated: false })
  }

  const content = () => {
    if (list.isPending)
      return (
        <View accessible accessibilityLabel={t('common.loading')} style={{ gap: tokens.space[4] }}>
          <Skeleton shape="card" />
          <Skeleton shape="card" />
        </View>
      )
    if (failed)
      return (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('moderation.fileError')}
          description={errorText(list.error)}
          action={
            <Button style={{ alignSelf: 'center' }} loading={list.isRefetching} onPress={() => void list.refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      )
    if (reports.length === 0) return <EmptyState icon={CheckCircleIcon} title={t(tab === 'open' ? 'moderation.todoEmptyTitle' : 'moderation.noHandledReport')} />
    return (
      <>
        {/* Tous ceux qui attendent, quel que soit le motif affiché. */}
        {file && closable && tab === 'open' && (
          <ListGroup surface="surface">
            <ListRow
              icon={ChecksIcon}
              label={t(file.openReports > 1 ? 'moderation.closeReports' : 'moderation.closeReport', { count: file.openReports })}
              control="chevron"
              onPress={() => router.push({ pathname: '/moderation/players/[userId]/closure', params: { userId, from: 'reports' } })}
              last
            />
          </ListGroup>
        )}
        <PlayerReports reports={reports} pseudonym={pseudonym} closable={closable} from="reports" />
        <FeedFooter {...feedFooterProps(source)} endLabel={t('workshop.reportsEnd')} />
      </>
    )
  }

  return (
    <Screen
      title={t('workshop.reports')}
      subtitle={pseudonym}
      back={t('moderation.file')}
      onBack={() => router.back()}
      onRefresh={() => list.refetch()}
      loadMore={loadMoreOptions(source)}
      scrollRef={scroller}
      sticky={
        <View style={{ gap: tokens.space[4], paddingVertical: tokens.space[3] }}>
          <Segmented
            label={t('workshop.reports')}
            value={tab}
            onChange={(next: Tab) => show(next)}
            options={[
              { value: 'open', label: t('workshop.todo') },
              { value: 'closed', label: t('moderation.handled') },
            ]}
            style={{ marginHorizontal: tokens.space[5] }}
          />
          {/* Quand le dernier signalement du motif choisi vient d'être clos, « Tous » permet d'en sortir. */}
          {(reasons.length > 1 || reason) && (
            <ScrollView
              horizontal
              scrollsToTop={false}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: tokens.space[5], gap: tokens.space[3] }}
            >
              <Chip selected={!reason} onPress={() => show(tab)}>
                {t('common.dotPair', { a: t('home.all'), b: String(first?.total ?? 0) })}
              </Chip>
              {reasons.map((item) => (
                <Chip key={item.reason} selected={reason === item.reason} onPress={() => show(tab, item.reason)}>
                  {playerReasonCountLabel(item, t, language)}
                </Chip>
              ))}
            </ScrollView>
          )}
        </View>
      }
      contentStyle={{ flexGrow: 1, gap: tokens.space[4], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[7] }}
    >
      {content()}
    </Screen>
  )
}
