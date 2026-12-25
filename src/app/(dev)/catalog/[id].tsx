import { useLocalSearchParams } from 'expo-router'
import { EmptyState, MobileTopBar, Screen, tokens, WarningIcon } from '@/design-system'
import { ThemeSwitch } from '@/dev/catalog/kit'
import { CATALOG } from '@/dev/catalog/registry'
import { router } from '@/shared/navigation/router'

export default function CatalogEntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const entry = CATALOG.find((candidate) => candidate.id === id)
  const header = <MobileTopBar variant="inline" back="Catalogue" onBack={() => router.back()} title={entry?.title ?? 'Introuvable'} />

  if (!entry) {
    return (
      <Screen header={header} scroll={false}>
        <EmptyState fill icon={WarningIcon} title="Composant introuvable" />
      </Screen>
    )
  }
  if (entry.fullscreen) return <entry.Demo />
  return (
    <Screen header={header} contentStyle={{ padding: tokens.space[5], gap: tokens.space[6] }} scrollProps={{ keyboardShouldPersistTaps: 'handled' }}>
      <ThemeSwitch />
      <entry.Demo />
    </Screen>
  )
}
