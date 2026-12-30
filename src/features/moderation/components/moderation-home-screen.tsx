import { staffMediaPurgeable, useModerationHomeScreen, useStaffMediaStats } from '@joutio/client/moderation'
import { BugIcon, FlagIcon, HardDrivesIcon, ImagesIcon, ListGroup, ListRow, Screen, tokens, UsersIcon } from '@/design-system'
import { useLocalSearchParams } from 'expo-router'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'

/** Modération (`moderation.md` § 2), ouverte par le Profil ou les Réglages du staff : une ligne par sorte de signalement et ce qui y attend, les images stockées et la place qu'elles prennent. */
export function ModerationHomeScreen() {
  const t = useT()
  const { from } = useLocalSearchParams<{ from?: string }>()
  const waiting = useModerationHomeScreen().data
  const storage = useStaffMediaStats().data
  return (
    <Screen
      title={t('moderation.title')}
      back={t(from === 'settings' ? 'profile.settings' : 'nav.profile')}
      onBack={() => router.back()}
      contentStyle={{ paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[7] }}
    >
      <ListGroup surface="surface">
        <ListRow icon={UsersIcon} label={t('search.players')} control="chevron" reports={waiting?.players} onPress={() => router.push('/moderation/players')} />
        <ListRow
          icon={FlagIcon}
          label={t('moderation.notices')}
          control="chevron"
          reports={waiting?.notices}
          onPress={() => router.push('/moderation/notices')}
        />
        <ListRow icon={BugIcon} label={t('moderation.bugs')} control="chevron" reports={waiting?.bugs} onPress={() => router.push('/moderation/bugs')} />
        <ListRow
          icon={ImagesIcon}
          label={t('moderation.media')}
          control="chevron"
          reports={storage && staffMediaPurgeable(storage)}
          onPress={() => router.push('/moderation/media')}
        />
        <ListRow icon={HardDrivesIcon} label={t('moderation.storage')} control="chevron" onPress={() => router.push('/moderation/storage')} last />
      </ListGroup>
    </Screen>
  )
}
