import {
  playerReasonCountLabel,
  staffDate,
  staffPlayerName,
  staffUntil,
  suspensionReason,
  useDeletePlayer,
  useStaffPlayerScreen,
  type StaffPlayerScreen,
} from '@joutio/client/moderation'
import { useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'
import {
  ArrowCounterClockwiseIcon,
  Avatar,
  Button,
  CalendarBlankIcon,
  CheckCircleIcon,
  ChecksIcon,
  CrownSimpleIcon,
  EmptyState,
  ListGroup,
  ListRow,
  Pill,
  PremiumBadge,
  ProhibitIcon,
  Screen,
  SectionHeader,
  ShieldCheckIcon,
  showDialog,
  Skeleton,
  Text,
  toast,
  tokens,
  TrashIcon,
  UserIcon,
  WarningCircleIcon,
} from '@/design-system'
import { errorText, toastError } from '@/lib/errors'
import { useLanguage, useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { playerAvatar } from '@/shared/utils/avatar'
import { PlayerReports } from './player-reports'

function PlayerFile({ file }: { file: StaffPlayerScreen }) {
  const t = useT()
  const language = useLanguage()
  const { account, currentSuspension, currentPremium, suspensions, premiums, openReports, closedReports, openReasons, latestReports } = file
  const { userId } = account
  const player = file.profile?.player
  const more = openReports > latestReports.length
  /** Une ligne du passé : elle ne s'ouvre que s'il y a quelque chose à lire. */
  const past = (count: number, open: () => void) => (count > 0 ? ({ control: 'chevron', onPress: open } as const) : ({ control: 'value' } as const))
  return (
    <>
      <View style={{ gap: tokens.space[4] }}>
        {currentSuspension && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: tokens.space[3] }}>
            <Pill tone="suspended">{t('moderation.playerSuspendedFor', { reason: suspensionReason(currentSuspension, t) })}</Pill>
            <Text variant="caption" color="muted">
              {staffUntil(currentSuspension.suspendedUntil, t, language)}
            </Text>
          </View>
        )}
        <ListGroup surface="surface">
          {player && (
            <ListRow
              leading={<Avatar name={player.pseudonym} src={playerAvatar(player)} size="sm" decorative />}
              label={t('moderation.seeProfile')}
              control="chevron"
              onPress={() => router.push({ pathname: '/moderation/player/[id]', params: { id: player.playerId } })}
            />
          )}
          <ListRow
            icon={ProhibitIcon}
            label={t('moderation.suspensions')}
            value={String(suspensions.length)}
            {...past(suspensions.length, () => router.push({ pathname: '/moderation/players/[userId]/[past]', params: { userId, past: 'suspensions' } }))}
          />
          <ListRow
            icon={CheckCircleIcon}
            label={t('moderation.handledReports')}
            value={String(closedReports)}
            {...past(closedReports, () => router.push({ pathname: '/moderation/players/[userId]/reports', params: { userId, tab: 'closed' } }))}
          />
          <ListRow
            icon={CrownSimpleIcon}
            label={t('premium.title')}
            value={currentPremium ? staffUntil(currentPremium.premiumUntil, t, language) : t('moderation.no')}
            {...past(premiums.length, () => router.push({ pathname: '/moderation/players/[userId]/[past]', params: { userId, past: 'premium' } }))}
          />
          <ListRow icon={ShieldCheckIcon} label={t('moderation.role')} value={t(account.staff ? 'moderation.staff' : 'moderation.rolePlayer')} control="value" />
          <ListRow icon={CalendarBlankIcon} label={t('moderation.registered')} value={staffDate(account.createdAt, language)} control="value" last />
        </ListGroup>
      </View>
      <PlayerDecisions file={file} />
      {openReports > 0 && (
        <View style={{ gap: tokens.space[4] }}>
          <SectionHeader title={t(openReports > 1 ? 'moderation.fileTodoMany' : 'moderation.fileTodoOne', { count: openReports })} />
          {more && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[3] }}>
              {openReasons.map((item) => (
                <Pill key={item.reason} tone="wrong">
                  {playerReasonCountLabel(item, t, language)}
                </Pill>
              ))}
            </View>
          )}
          <PlayerReports reports={latestReports} pseudonym={player?.pseudonym} closable={file.actions.includes('CLOSE_REPORTS')} />
          {more && (
            <Button full variant="gray" tone="neutral" onPress={() => router.push({ pathname: '/moderation/players/[userId]/reports', params: { userId } })}>
              {t('moderation.seeReports', { count: openReports })}
            </Button>
          )}
        </View>
      )}
    </>
  )
}

/** Ce que le serveur permet sur ce compte, une ligne par décision : clore ses signalements, le suspendre ou le réactiver. */
function PlayerDecisions({ file }: { file: StaffPlayerScreen }) {
  const t = useT()
  const { actions, openReports } = file
  const params = { userId: file.account.userId }
  const suspendable = actions.includes('SUSPEND')
  const suspended = actions.includes('REINSTATE')
  const closable = actions.includes('CLOSE_REPORTS')
  if (!closable && !suspendable && !suspended) return null
  return (
    <View style={{ gap: tokens.space[4] }}>
      <SectionHeader title={t('moderation.decisions')} />
      <ListGroup surface="surface">
        {closable && (
          <ListRow
            icon={ChecksIcon}
            label={t(openReports > 1 ? 'moderation.closeReports' : 'moderation.closeReport', { count: openReports })}
            control="chevron"
            onPress={() => router.push({ pathname: '/moderation/players/[userId]/closure', params })}
            last={!suspendable && !suspended}
          />
        )}
        {suspended && (
          <ListRow
            icon={ArrowCounterClockwiseIcon}
            label={t('moderation.reactivatePlayer')}
            control="chevron"
            onPress={() => router.push({ pathname: '/moderation/players/[userId]/reinstatement', params })}
            last
          />
        )}
        {suspendable && (
          <ListRow
            icon={ProhibitIcon}
            label={t('moderation.suspendPlayer')}
            control="chevron"
            destructive
            onPress={() => router.push({ pathname: '/moderation/players/[userId]/suspension', params })}
            last
          />
        )}
      </ListGroup>
    </View>
  )
}

/**
 * Dossier d'un joueur (`moderation.md` § 4) : son nom reste dans la barre au défilement, son compte tient en quelques lignes,
 * puis ce qu'il reste à juger. Sa longueur ne dépend pas du nombre de signalements : les motifs les résument, les trois derniers
 * les illustrent, leur page les liste tous.
 */
export function ModerationPlayerScreen() {
  const t = useT()
  const language = useLanguage()
  const { userId, from } = useLocalSearchParams<{ userId: string; from?: 'player' | 'notifications' }>()
  const { data, isError, error, isRefetching, refetch } = useStaffPlayerScreen(userId)
  const remove = useDeletePlayer(userId)
  const known = data && data.account.status !== 'DELETED' ? data : undefined
  const name = known && staffPlayerName(known.account.status, known.profile?.player.pseudonym, t)
  // La suppression quitte l'écran : le dialogue la porte.
  const confirmDeletion = () =>
    showDialog({
      title: t('moderation.deletePlayerTitle', { name: name ?? '' }),
      message: t('moderation.deletePlayerText'),
      tone: 'danger',
      icon: TrashIcon,
      actions: [
        {
          label: t('moderation.deletePlayerConfirm'),
          variant: 'filled',
          tone: 'destructive',
          onPress: () =>
            remove().then(
              () => {
                toast.success(t('moderation.deletePlayerDone'))
                router.back()
              },
              (failure: unknown) => {
                toastError(failure, t('moderation.deletePlayerError'))
                throw failure
              },
            ),
        },
        { label: t('common.cancel'), variant: 'plain', tone: 'neutral' },
      ],
    })
  const content = () => {
    if (!data)
      return isError ? (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('moderation.fileError')}
          description={errorText(error)}
          action={
            <Button loading={isRefetching} onPress={() => void refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : (
        <View accessible accessibilityLabel={t('common.loading')} style={{ gap: tokens.space[6] }}>
          <Skeleton shape="card" />
          <Skeleton shape="card" />
        </View>
      )
    if (data.account.status === 'DELETED')
      return (
        <EmptyState
          icon={UserIcon}
          title={t('moderation.reporterDeleted')}
          description={t('moderation.fileDeletedText', { date: staffDate(data.account.createdAt, language) })}
        />
      )
    return <PlayerFile file={data} />
  }
  return (
    <Screen
      title={name ?? t('moderation.file')}
      subtitle={known?.account.email}
      badge={known?.profile?.player.premium ? <PremiumBadge size={22} /> : undefined}
      back={t(from === 'player' ? 'player.title' : from === 'notifications' ? 'home.notifications' : 'search.players')}
      onBack={() => router.back()}
      onRefresh={() => refetch()}
      bottomBar={
        known?.actions.includes('DELETE') ? (
          <View style={{ paddingHorizontal: tokens.space[5], paddingVertical: tokens.space[3] }}>
            <Button full size="L" variant="tinted" tone="destructive" icon={TrashIcon} onPress={confirmDeletion}>
              {t('moderation.deletePlayer')}
            </Button>
          </View>
        ) : undefined
      }
      contentStyle={{ flexGrow: 1, gap: tokens.space[7], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[7] }}
    >
      {content()}
    </Screen>
  )
}
