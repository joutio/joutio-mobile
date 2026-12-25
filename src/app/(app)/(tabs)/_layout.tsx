import { Tabs } from 'expo-router/js-tabs'
import { HouseIcon, JoTabBar, LightningIcon, SquaresFourIcon, UserIcon, UsersThreeIcon, type Icon, useTheme } from '@/design-system'
import { useShellScreen } from '@joutio/client/home'
import { useT, type MessageKey } from '@/lib/i18n'

/** Navigation principale (`accueil.md` § 3) : 5 onglets, dans cet ordre. */
const TABS: { name: string; title: MessageKey; icon: Icon }[] = [
  { name: 'home', title: 'nav.home', icon: HouseIcon },
  { name: 'topics', title: 'nav.topics', icon: SquaresFourIcon },
  { name: 'social', title: 'nav.social', icon: UsersThreeIcon },
  { name: 'challenges', title: 'nav.challenges', icon: LightningIcon },
  { name: 'profile', title: 'nav.profile', icon: UserIcon },
]

const ICONS = Object.fromEntries(TABS.map((tab) => [tab.name, tab.icon]))

/** Barre d'onglets Joutio (`JoTabBar`, `BottomNav` du lab), sur iOS comme sur Android. */
export default function TabsLayout() {
  const t = useT()
  const { colors } = useTheme()
  // Pastilles de la coque : modération sur Accueil ; sur Défis, défis reçus en attente et salons d'un défi accepté.
  const shell = useShellScreen().data
  const badges: Partial<Record<string, number>> = { home: shell?.moderationBadge, challenges: shell?.challengesBadge }

  return (
    <Tabs tabBar={(props) => <JoTabBar {...props} icons={ICONS} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{ title: t(tab.title), tabBarBadge: badges[tab.name] || undefined }}
        />
      ))}
    </Tabs>
  )
}
