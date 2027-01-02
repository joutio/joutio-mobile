import { useSessionScreen } from '@joutio/client/account'
import { presenceText, quickPlayLabel, useShellScreen } from '@joutio/client/home'
import { moderationWaiting, useModerationHomeScreen } from '@joutio/client/moderation'
import { Tabs } from 'expo-router/js-tabs'
import { getFocusedRouteNameFromRoute } from 'expo-router/react-navigation'
import { useCallback, type ComponentProps } from 'react'
import {
  BellRingingIcon,
  EyeIcon,
  EyeSlashIcon,
  HouseIcon,
  JoTabBar,
  LightningIcon,
  PresencePeek,
  SlidersHorizontalIcon,
  SquaresFourIcon,
  UserIcon,
  UsersThreeIcon,
  usePresencePeek,
  useTheme,
  type Icon,
  type PeekSide,
} from '@/design-system'
import { useAskAccount, useIsGuest } from '@/features/auth'
import { refreshPushPermission } from '@/features/notifications/lib/expo-push'
import { PlayerSeekerCard, useMyQuickMatch } from '@/features/quick-match'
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

/** La barre, et l'éclair au milieu : il ouvre Jouer, et un appui long sort sa carte pour régler sa présence d'un glissement. */
function TabBar(props: TabBarProps) {
  const t = useT()
  const mine = useMyQuickMatch()
  const { visible, alerted, setVisible, setAlerted } = mine
  const { state, descriptors } = props
  const current = state.routes[state.index]
  const backLabel = (current && descriptors[current.key]?.options.title) ?? t('nav.home')
  const choose = useCallback(
    async (side: PeekSide) => {
      if (side === 'up') {
        router.push({ pathname: '/quick-match/settings', params: { backLabel } })
        return
      }
      const on = side === 'right'
      if (visible !== on) setVisible(on)
      if (alerted === on) return
      // Notifications coupées : il reste visible, et la page dit quoi faire.
      if (on && !(await refreshPushPermission())) router.push({ pathname: '/quick-match/notify', params: { backLabel } })
      else setAlerted(on)
    },
    [alerted, backLabel, setAlerted, setVisible, visible],
  )
  const { hold, peek } = usePresencePeek({ onChoose: (side) => void choose(side) })
  return (
    <>
      {mine.card && (
        <PresencePeek
          {...peek}
          status={{ icon: visible ? EyeIcon : EyeSlashIcon, label: presenceText(mine, t) }}
          hidden={!visible}
          left={{ icon: EyeSlashIcon, label: t('quickMatch.peekOff'), hint: t('quickMatch.peekOffHint') }}
          up={{ icon: SlidersHorizontalIcon, label: t('quickMatch.peekSettings'), hint: t('quickMatch.peekSettingsHint') }}
          right={{ icon: BellRingingIcon, label: t('quickMatch.peekOn'), hint: t('quickMatch.peekOnHint') }}
        >
          <PlayerSeekerCard seeker={mine.card} topic={mine.topic} />
        </PresencePeek>
      )}
      <JoTabBar
        {...props}
        icons={ICONS}
        action={{
          label: t('nav.play'),
          icon: LightningIcon,
          ready: alerted,
          count: mine.waiting,
          description: quickPlayLabel(mine, t),
          onPress: () => router.push('/quick-match'),
          hold: mine.card ? hold : undefined,
        }}
      />
    </>
  )
}

/** Barre d'un invité : l'éclair dit combien de joueurs sont là, et demande un compte. */
function GuestTabBar(props: TabBarProps) {
  const t = useT()
  const { waiting } = useMyQuickMatch()
  const ask = useAskAccount()
  return (
    <JoTabBar
      {...props}
      icons={ICONS}
      action={{
        label: t('nav.play'),
        icon: LightningIcon,
        count: waiting,
        description: quickPlayLabel({ alerted: false, waiting }, t),
        onPress: () => ask('play', '/quick-match'),
      }}
    />
  )
}

/** Barre du staff : ce qui attend dans Modération, sur Profil ; lu pour lui seul. */
function StaffTabBar(props: TabBarProps) {
  const waiting = useModerationHomeScreen().data
  return <TabBar {...props} reports={{ profile: waiting && moderationWaiting(waiting) }} />
}

/** Recherche : le clavier prend la place de la barre (`recherche.md` § 1). */
const searching = ({ state }: TabBarProps) => {
  const tab = state.routes[state.index]
  return tab !== undefined && getFocusedRouteNameFromRoute(tab) === 'search'
}

/** Barre d'onglets Joutio (`JoTabBar`, `BottomNav` du lab), sur iOS comme sur Android. */
export default function TabsLayout() {
  const t = useT()
  const { colors } = useTheme()
  const staff = useSessionScreen().data?.staff ?? false
  const guest = useIsGuest()
  // Pastilles de la coque : modération sur Accueil ; sur Social, défis reçus en attente et salons d'un défi accepté.
  const shell = useShellScreen().data
  // Rien n'attend un invité.
  const badges: Partial<Record<string, number>> = guest ? {} : { home: shell?.moderationBadge, social: shell?.challengesBadge }

  return (
    <Tabs
      tabBar={(props) => {
        const Bar = guest ? GuestTabBar : staff ? StaffTabBar : TabBar
        return <Bar {...props} hidden={searching(props)} />
      }}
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
