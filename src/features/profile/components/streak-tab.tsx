import { calendarOf, streakHint, useStreakScreen, weekOf } from '@joutio/client/player'
import { View } from 'react-native'
import { Button, EmptyState, SectionHeader, Skeleton, Stat, Streak, StreakCalendar, TabScrollView, tokens, useTheme, WarningCircleIcon } from '@/design-system'
import { formatNumber } from '@/features/topic/lib/format'
import { currentLanguage, useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'

function Card({ children }: { children: React.ReactNode }) {
  const { colors, radius } = useTheme()
  return <View style={[{ borderRadius: radius.lg, backgroundColor: colors.surface, padding: tokens.space[5] }]}>{children}</View>
}

/**
 * Onglet Série (`profil.md` § 2) : compteur et semaine, En cours / Record / Jours actifs, et calendrier du
 * mois (`StreakScreen`). Un jour compte dès qu'un duel entre joueurs est terminé ; un jour manqué remet à
 * zéro.
 */
export function StreakTab({ activity }: { activity: ReturnType<typeof useStreakScreen> }) {
  const t = useT()
  const data = activity.data
  return (
    <TabScrollView
      contentContainerStyle={{ gap: tokens.space[6], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }}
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
          description={errorText(activity.error)}
          action={
            <Button loading={activity.isRefetching} onPress={() => void activity.refetch()}>
              {t('callback.retry')}
            </Button>
          }
        />
      ) : (
        <>
          <View style={{ gap: tokens.space[4] }}>
            <SectionHeader title={t('profile.streak')} />
            <Card>
              <Streak count={data.currentStreak} hint={streakHint(data, t, new Date())} week={weekOf(data, new Date())} />
            </Card>
            <View style={{ flexDirection: 'row', gap: tokens.space[3] }}>
              <Stat label={t('mobile.profile.ongoing')} value={formatNumber(data.currentStreak)} tone="accent" compact />
              <Stat label={t('streak.best')} value={formatNumber(data.longestStreak)} compact />
              <Stat label={t('streak.activeDays')} value={formatNumber(data.totalActiveDays)} compact />
            </View>
          </View>
          <View style={{ gap: tokens.space[4] }}>
            <SectionHeader title={t('profile.calendar')} />
            <Card>
              <StreakCalendar {...calendarOf(data, t, currentLanguage(), new Date())} />
            </Card>
          </View>
        </>
      )}
    </TabScrollView>
  )
}
