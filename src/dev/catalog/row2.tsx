import { useState } from 'react'
import { View } from 'react-native'
import { router } from '@/shared/navigation/router'
import {
  BottomNav,
  Button,
  HouseIcon,
  LightningIcon,
  ListRow,
  MagnifyingGlassIcon,
  Screen,
  SearchField,
  SquaresFourIcon,
  Text,
  tokens,
  UserIcon,
  UsersThreeIcon,
} from '@/design-system'
import { Specimen } from './kit'

export const NAV_ITEMS = [
  { key: 'home', label: 'Accueil', icon: HouseIcon },
  { key: 'topics', label: 'Sujets', icon: SquaresFourIcon },
  { key: 'social', label: 'Social', icon: UsersThreeIcon },
  { key: 'challenges', label: 'Défis', icon: LightningIcon, badge: 2 },
  { key: 'profile', label: 'Profil', icon: UserIcon },
] as const

type NavKey = (typeof NAV_ITEMS)[number]['key']

export function BottomNavDemo() {
  const [active, setActive] = useState<NavKey>('home')
  return (
    <>
      <Specimen label="Sans safe area ici : la vraie barre est dans l'aperçu des onglets">
        <BottomNav items={NAV_ITEMS} active={active} onChange={setActive} />
      </Specimen>
      <Button variant="tinted" full onPress={() => router.push('/tabs/home')}>
        Aperçu des onglets (Tabs + JoTabBar)
      </Button>
    </>
  )
}

/** Plein écran : le champ de recherche reste collé sous la barre (`Screen` `sticky`). */
export function StickyScreenDemo() {
  const [query, setQuery] = useState('')
  return (
    <Screen
      title="Bloc collé"
      back="Catalogue"
      onBack={() => router.back()}
      sticky={
        <View style={{ paddingHorizontal: tokens.space[5], paddingVertical: tokens.space[3] }}>
          <SearchField value={query} onChange={setQuery} onCancel={() => setQuery('')} />
        </View>
      }
    >
      <View style={{ padding: tokens.space[5], gap: tokens.space[3] }}>
        <Text variant="title2">Identité, défile</Text>
        <Text color="muted">Le contexte passe sous la barre et le champ, derrière le flou.</Text>
      </View>
      {Array.from({ length: 30 }, (_, index) => (
        <ListRow key={index} icon={MagnifyingGlassIcon} label={`Résultat ${index + 1}`} last={index === 29} />
      ))}
    </Screen>
  )
}
