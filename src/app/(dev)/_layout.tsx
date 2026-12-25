import { Stack } from 'expo-router'
import { useTheme } from '@/design-system'

/** Catalogue et aperçus : réservés aux administrateurs connectés dans le layout racine. */
export default function DevLayout() {
  const { colors } = useTheme()
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
}
