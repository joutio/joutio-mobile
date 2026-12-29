import { useModerationHomeScreen } from '@joutio/client/moderation'
import { FlagIcon, ImagesIcon, ListGroup, ListRow, Screen, tokens, UsersIcon } from '@/design-system'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'

/** Modération (`moderation.md` § 2), ouverte depuis les Réglages du staff : une ligne par sorte de signalement et ce qui y attend, puis les images stockées. */
export function ModerationHomeScreen() {
  const t = useT()
  const waiting = useModerationHomeScreen().data
  return (
    <Screen
      title={t('moderation.title')}
      back={t('profile.settings')}
      onBack={() => router.back()}
      contentStyle={{ gap: tokens.space[6], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[7] }}
    >
      <ListGroup surface="surface">
        <ListRow icon={UsersIcon} label={t('search.players')} control="chevron" reports={waiting?.players} onPress={() => router.push('/moderation/players')} />
        <ListRow icon={FlagIcon} label={t('moderation.notices')} control="chevron" reports={waiting?.notices} onPress={() => router.push('/moderation/notices')} last />
      </ListGroup>
      <ListGroup surface="surface">
        <ListRow icon={ImagesIcon} label={t('moderation.media')} onPress={() => router.push('/moderation/media')} last />
      </ListGroup>
    </Screen>
  )
}
