import { Stack } from 'expo-router'
import { useTheme } from '@/design-system'

export default function ModerationLayout() {
  const { colors } = useTheme()
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
}
