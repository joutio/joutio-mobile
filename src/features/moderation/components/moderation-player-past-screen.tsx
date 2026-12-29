import { premiumRow, suspensionRow, useStaffPlayerScreen } from '@joutio/client/moderation'
import { useLocalSearchParams } from 'expo-router'
import { Button, EmptyState, ListGroup, ListRow, Screen, Skeleton, tokens, WarningCircleIcon } from '@/design-system'
import { errorText } from '@/lib/errors'
import { useLanguage, useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'

/** Le passé d'un joueur (`moderation.md` § 4) : ses suspensions ou ses droits Premium. */
export function ModerationPlayerPastScreen() {
  const t = useT()
  const language = useLanguage()
  const { userId, past } = useLocalSearchParams<{ userId: string; past: 'suspensions' | 'premium' }>()
  const { data, isError, error, isRefetching, refetch } = useStaffPlayerScreen(userId)
  const content = () => {
    if (!data)
      return isError ? (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('moderation.fileError')}
          description={errorText(error)}
          action={
            <Button style={{ alignSelf: 'center' }} loading={isRefetching} onPress={() => void refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : (
        <Skeleton shape="card" />
      )
    const rows = past === 'suspensions' ? data.suspensions.map((item) => suspensionRow(item, t, language)) : data.premiums.map((item) => premiumRow(item, t, language))
    return (
      <ListGroup surface="surface">
        {rows.map((row, index) => (
          <ListRow key={row.id} label={row.label} sub={row.sub} control="none" last={index === rows.length - 1} />
        ))}
      </ListGroup>
    )
  }
  return (
    <Screen
      title={t(past === 'suspensions' ? 'moderation.suspensions' : 'premium.title')}
      subtitle={data?.profile?.player.pseudonym}
      back={t('moderation.file')}
      onBack={() => router.back()}
      onRefresh={() => refetch()}
      contentStyle={{ flexGrow: 1, paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[7] }}
    >
      {content()}
    </Screen>
  )
}
