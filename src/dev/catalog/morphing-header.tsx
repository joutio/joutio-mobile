import { useState } from 'react'
import { View } from 'react-native'
import { BellIcon, Button, GearSixIcon, IconButton, ListRow, Screen, TabScrollView, TabsScrollView, tokens } from '@/design-system'
import { router } from '@/shared/navigation/router'
import { ThemeSwitch } from './kit'

type Source = 'scroll' | 'tabs'

const rows = (label: string) =>
  Array.from({ length: 30 }, (_, index) => <ListRow key={index} label={`${label} ${index + 1}`} control="none" last={index === 29} />)

/** Les deux sources de défilement de la barre du haut : une liste ordinaire, puis des onglets repliables. */
export function MorphingHeaderDemo() {
  const [source, setSource] = useState<Source>('scroll')
  const [long, setLong] = useState(false)
  const title = long ? 'Un très long titre qui ne doit jamais passer sous les actions' : 'Grand titre'
  const actions = (
    <>
      <IconButton icon={BellIcon} label="Notifications" variant="plain" tone="neutral" />
      <IconButton icon={GearSixIcon} label="Réglages" variant="plain" tone="neutral" />
    </>
  )
  const controls = (
    <View style={{ gap: tokens.space[3], paddingHorizontal: tokens.space[5], paddingBottom: tokens.space[4] }}>
      <ThemeSwitch />
      <Button variant="tinted" full onPress={() => setLong(!long)}>
        {long ? 'Titre court' : 'Titre long'}
      </Button>
      <Button variant="tinted" full onPress={() => setSource(source === 'scroll' ? 'tabs' : 'scroll')}>
        {source === 'scroll' ? 'Passer aux onglets repliables' : 'Passer à la liste simple'}
      </Button>
    </View>
  )

  // Dans un `Screen` à grand titre, les onglets posent seuls la place du titre et le replient.
  if (source === 'tabs')
    return (
      <Screen scroll={false} title={title} back="Catalogue" onBack={() => router.back()} actions={actions}>
        <TabsScrollView
          label="Onglets"
          onRefresh={() => new Promise((resolve) => setTimeout(resolve, 800))}
          intro={controls}
          pages={[
            { value: 'first', label: 'Premier', content: <TabScrollView>{rows('Premier')}</TabScrollView> },
            { value: 'second', label: 'Second', content: <TabScrollView>{rows('Second')}</TabScrollView> },
          ]}
        />
      </Screen>
    )

  return (
    <Screen title={title} back="Catalogue" onBack={() => router.back()} actions={actions}>
      {controls}
      {rows('Ligne')}
    </Screen>
  )
}
