import { useState } from 'react'
import { LargeTitleSpacer, NotificationBell, Screen, SearchHeader, Text, tokens, useLargeTitleScroll } from '@/design-system'
import Animated from 'react-native-reanimated'
import { ThemeSwitch } from './kit'

export function SearchHeaderDemo() {
  const [query, setQuery] = useState('')
  const [action, setAction] = useState('')
  const [searching, setSearching] = useState(false)
  const { ref, scrollY } = useLargeTitleScroll()
  return (
    <Screen
      scroll={false}
      title="Recherche"
      scrollY={scrollY}
      searching={searching}
      actions={<NotificationBell count={3} onPress={() => setAction('Notifications')} />}
      sticky={
        <SearchHeader
          value={query}
          onChange={setQuery}
          onSearchingChange={setSearching}
          placeholder="Chercher un sujet"
          onFilter={() => setAction('Filtres')}
        />
      }
    >
      <Animated.ScrollView ref={ref} contentContainerStyle={{ padding: tokens.space[5], gap: tokens.space[5] }} keyboardShouldPersistTaps="handled">
        <LargeTitleSpacer />
        <ThemeSwitch />
        <Text>Touche le champ : la barre, le champ et le contenu montent d’un bloc. Le filtre disparaît. Annuler refait le chemin inverse.</Text>
        <Text>{query ? `Recherche : ${query}` : 'Aucune recherche'}</Text>
        <Text>{action}</Text>
        {Array.from({ length: 20 }, (_, index) => (
          <Text key={index} color="muted">
            Ligne {index + 1}
          </Text>
        ))}
      </Animated.ScrollView>
    </Screen>
  )
}
