import { useLocalSearchParams } from 'expo-router'
import { EmptyState, Screen, tokens, WarningIcon } from '@/design-system'
import { ThemeSwitch } from '@/dev/catalog/kit'
import { CATALOG } from '@/dev/catalog/registry'
import { router } from '@/shared/navigation/router'

export default function CatalogEntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const entry = CATALOG.find((candidate) => candidate.id === id)
  const largeTitle = { title: entry?.title ?? 'Introuvable', back: 'Catalogue', onBack: () => router.back() }

  if (!entry) {
    return (
      <Screen largeTitle={{ ...largeTitle, compact: true }} scroll={false}>
        <EmptyState fill icon={WarningIcon} title="Composant introuvable" />
      </Screen>
    )
  }
  if (entry.fullscreen) return <entry.Demo />
  return (
    <Screen largeTitle={largeTitle} contentStyle={{ padding: tokens.space[5], gap: tokens.space[6] }} scrollProps={{ keyboardShouldPersistTaps: 'handled' }}>
      <ThemeSwitch />
      <entry.Demo />
    </Screen>
  )
}
