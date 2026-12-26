import { useState } from 'react'
import { View } from 'react-native'
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated'
import {
  BellIcon,
  Button,
  CaretLeftIcon,
  GearSixIcon,
  IconButton,
  LargeTitleSpacer,
  ListRow,
  MorphingHeader,
  Screen,
  TabScrollView,
  TabsScrollView,
  tokens,
  useBottomInset,
  useTheme,
} from '@/design-system'
import { router } from '@/shared/navigation/router'
import { ThemeSwitch } from './kit'

type Source = 'scroll' | 'tabs'

const rows = (label: string) =>
  Array.from({ length: 30 }, (_, index) => <ListRow key={index} label={`${label} ${index + 1}`} control="none" last={index === 29} />)

/** Les deux sources de défilement du `MorphingHeader` : une liste ordinaire, puis des onglets repliables. */
export function MorphingHeaderDemo() {
  const { colors } = useTheme()
  const bottom = useBottomInset()
  const [source, setSource] = useState<Source>('scroll')
  const [long, setLong] = useState(false)
  const scrollY = useSharedValue(0)
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y
  })
  const title = long ? 'Un très long titre qui ne doit jamais passer sous les actions' : 'Grand titre'
  const back = <IconButton icon={CaretLeftIcon} label="Catalogue" variant="plain" tone="neutral" onPress={() => router.back()} />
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
      <Button
        variant="tinted"
        full
        onPress={() => {
          scrollY.value = 0
          setSource(source === 'scroll' ? 'tabs' : 'scroll')
        }}
      >
        {source === 'scroll' ? 'Passer aux onglets repliables' : 'Passer à la liste simple'}
      </Button>
    </View>
  )

  // Dans un `Screen` à grand titre, les onglets posent seuls la place du titre et le replient.
  if (source === 'tabs')
    return (
      <Screen scroll={false} largeTitle={{ title, leftAction: back, rightAction: actions, scrollY }}>
        <TabsScrollView
          label="Onglets"
          onRefresh={() => new Promise((resolve) => setTimeout(resolve, 800))}
          header={controls}
          pages={[
            { value: 'first', label: 'Premier', content: <TabScrollView>{rows('Premier')}</TabScrollView> },
            { value: 'second', label: 'Second', content: <TabScrollView>{rows('Second')}</TabScrollView> },
          ]}
        />
      </Screen>
    )

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <MorphingHeader title={title} scrollY={scrollY} leftAction={back} rightAction={actions} />
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingBottom: bottom }}>
        <LargeTitleSpacer />
        {controls}
        {rows('Ligne')}
      </Animated.ScrollView>
    </View>
  )
}
