import { useSessionScreen } from '@joutio/client/account'
import { moderationWaiting, useModerationHomeScreen } from '@joutio/client/moderation'
import { Tabs } from 'expo-router/js-tabs'
import type { ComponentProps } from 'react'
import { HouseIcon, JoTabBar, LightningIcon, SquaresFourIcon, UserIcon, UsersThreeIcon, type Icon, useTheme } from '@/design-system'
import { useShellScreen, useSomeoneSearching } from '@joutio/client/home'
import { useT, type MessageKey } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'

/** Navigation principale (`accueil.md` § 3) : 4 onglets, dans cet ordre. */
const TABS: { name: string; title: MessageKey; icon: Icon }[] = [
  { name: 'home', title: 'nav.home', icon: HouseIcon },
  { name: 'topics', title: 'nav.topics', icon: SquaresFourIcon },
  { name: 'social', title: 'nav.social', icon: UsersThreeIcon },
  { name: 'profile', title: 'nav.profile', icon: UserIcon },
]

const ROOTS = { home: '/home', topics: '/topics', social: '/social', profile: '/profile' } as const

const ICONS = Object.fromEntries(TABS.map((tab) => [tab.name, tab.icon]))

type TabBarProps = Omit<ComponentProps<typeof JoTabBar>, 'icons' | 'action'>

/** La barre, et l'éclair au milieu : allumé quand quelqu'un cherche un adversaire. */
function TabBar(props: TabBarProps) {
  const t = useT()
  const searching = useSomeoneSearching()
  return (
    <JoTabBar
      {...props}
      icons={ICONS}
      action={{
        label: t('nav.play'),
        icon: LightningIcon,
        live: searching,
        description: t(searching ? 'nav.playSearching' : 'nav.play'),
        onPress: () => router.push('/quick-match'),
      }}
    />
  )
}

/** Barre du staff : ce qui attend dans Modération, sur Profil ; lu pour lui seul. */
function StaffTabBar(props: TabBarProps) {
  const waiting = useModerationHomeScreen().data
  return <TabBar {...props} reports={{ profile: waiting && moderationWaiting(waiting) }} />
}

/** Barre d'onglets Joutio (`JoTabBar`, `BottomNav` du lab), sur iOS comme sur Android. */
export default function TabsLayout() {
  const t = useT()
  const { colors } = useTheme()
  const staff = useSessionScreen().data?.staff ?? false
  // Pastilles de la coque : modération sur Accueil ; sur Social, défis reçus en attente et salons d'un défi accepté.
  const shell = useShellScreen().data
  const badges: Partial<Record<string, number>> = { home: shell?.moderationBadge, social: shell?.challengesBadge }

  return (
    <Tabs
      tabBar={(props) => (staff ? <StaffTabBar {...props} /> : <TabBar {...props} />)}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
      // Toucher l'onglet actif ouvre sa racine (`navigation.md`). La pile le fait quand la racine est dessous ; une pile
      // jamais visitée, ouverte directement sur une page (fiche joueur depuis une notification), n'en a pas : elle y est ramenée.
      screenListeners={({ navigation, route }) => ({
        tabPress: (event) => {
          const tabs = navigation.getState()
          const current = tabs.routes[tabs.index]
          const pages = current?.state?.routes
          if (current?.key !== route.key || !pages || pages[0]?.name === 'index') return
          event.preventDefault()
          if (pages.length > 1) router.dismissAll()
          router.replace(ROOTS[route.name as keyof typeof ROOTS])
        },
      })}
    >
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} options={{ title: t(tab.title), tabBarBadge: badges[tab.name] || undefined }} />
      ))}
    </Tabs>
  )
}
