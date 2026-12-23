import { useSessionScreen } from '@joutio/client/account'
import { calendarOf, streakHint, useStreakScreen, weekOf } from '@joutio/client/player'
import { router } from '@/shared/navigation/router'
import { View } from 'react-native'
import {
  Button,
  EmptyState,
  MobileTopBar,
  RewardCard,
  Screen,
  Skeleton,
  Stat,
  Streak,
  StreakCalendar,
  tokens,
  useTheme,
  WarningCircleIcon,
} from '@/design-system'
import { formatNumber } from '@/features/topic/lib/format'
import { useAvatarPreview } from '@/features/avatar/lib/avatar-preview'
import { micahEntry } from '@/features/avatar/lib/avatar-styles'
import { useRefreshActive } from '@/shared/hooks/use-refresh-active'
import { currentLanguage, useT } from '@/lib/i18n'

function Card({ children }: { children: React.ReactNode }) {
  const { colors, radius } = useTheme()
  return <View style={[{ borderRadius: radius.lg, backgroundColor: colors.surface, padding: tokens.space[5] }]}>{children}</View>
}

/**
 * Série (`profil.md` § 2) : compteur et semaine, En cours / Record / Jours actifs, calendrier du mois et récompense
 * Micah (`StreakScreen`). Un jour compte dès qu'un duel entre joueurs est terminé ; un jour manqué remet à zéro.
 */
export function StreakScreen() {
  const t = useT()
  const activity = useStreakScreen()
  const data = activity.data
  // Micah se porte débloqué par le badge, ou avec Premium.
  const premium = useSessionScreen().data?.premium != null
  const pageRefresh = useRefreshActive(activity)
  const preview = useAvatarPreview()
  const micah = data ? micahEntry(data.micah, { usable: data.micah.unlocked || premium, active: data.micah.worn }) : undefined
  return (
    <Screen
      onRefresh={pageRefresh.refresh}
      inTabs
      header={<MobileTopBar variant="inline" back={t('nav.profile')} onBack={() => router.back()} title={t('profile.streak')} />}
      contentStyle={{ gap: tokens.space[5], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }}
    >
      {activity.isPending ? (
        <>
          <Skeleton shape="card" />
          <Skeleton shape="card" style={{ height: 280 }} />
        </>
      ) : activity.isError || !data ? (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('streak.error')}
          description={t('home.errorText')}
          action={
            <Button style={{ alignSelf: 'center' }} loading={activity.isRefetching} onPress={() => void activity.refetch()}>
              {t('callback.retry')}
            </Button>
          }
        />
      ) : (
        <>
          <Card>
            <Streak count={data.currentStreak} hint={streakHint(data, t, new Date())} week={weekOf(data, new Date())} />
          </Card>
          <View style={{ flexDirection: 'row', gap: tokens.space[3] }}>
            <Stat label={t('mobile.profile.ongoing')} value={formatNumber(data.currentStreak)} tone="accent" compact />
            <Stat label={t('streak.best')} value={formatNumber(data.longestStreak)} compact />
            <Stat label={t('streak.activeDays')} value={formatNumber(data.totalActiveDays)} compact />
          </View>
          <Card>
            <StreakCalendar {...calendarOf(data, t, currentLanguage(), new Date())} />
          </Card>
          {micah && (
            <RewardCard
              title={micah.title}
              state={micah.state}
              rule={micah.rule}
              progress={micah.progress}
              progressLabel={micah.progressLabel}
              image={preview('MICAH')}
            />
          )}
        </>
      )}
    </Screen>
  )
}
