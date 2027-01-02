import { Button, EmptyState, Screen, UserIcon, UsersThreeIcon } from '@/design-system'
import { useT } from '@/lib/i18n'
import { useAskAccount } from '../hooks/use-guest'

const TABS = {
  social: { title: 'nav.social', icon: UsersThreeIcon, heading: 'guest.socialTitle', description: 'guest.socialText', path: '/social' },
  profile: { title: 'nav.profile', icon: UserIcon, heading: 'guest.profileTitle', description: 'guest.profileText', path: '/profile' },
} as const

/** Social et Profil d'un invité : ce que l'onglet lui apporterait, et la page du compte. */
export function GuestTab({ tab }: { tab: keyof typeof TABS }) {
  const t = useT()
  const ask = useAskAccount()
  const { title, icon, heading, description, path } = TABS[tab]
  return (
    <Screen title={t(title)} contentStyle={{ flexGrow: 1, justifyContent: 'center' }}>
      <EmptyState
        icon={icon}
        title={t(heading)}
        description={t(description)}
        action={<Button onPress={() => ask(tab, path)}>{t('guest.createAccount')}</Button>}
      />
    </Screen>
  )
}
