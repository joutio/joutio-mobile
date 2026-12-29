import { ListChecksIcon, ListGroup, ListRow, Screen, tokens } from '@/design-system'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'

/** Modération (`moderation.md` § 2), ouverte depuis les Réglages du staff : une ligne par sorte de signalement. */
export function ModerationHomeScreen() {
  const t = useT()
  return (
    <Screen
      title={t('moderation.title')}
      back={t('profile.settings')}
      onBack={() => router.back()}
      contentStyle={{ paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[7] }}
    >
      <ListGroup surface="surface">
        <ListRow icon={ListChecksIcon} label={t('workshop.questions')} control="chevron" onPress={() => router.push('/moderation/questions')} last />
      </ListGroup>
    </Screen>
  )
}
